import { prisma } from "@/lib/prisma"
import { APP_VERSION } from "@/lib/app-version"
import type { HourBucket } from "@/lib/system-monitoring"

// Data rinci Dashboard Super Admin (monitoring keamanan & sistem). Semua
// read-only, dihitung dari Log Aktivitas + tabel akun pada rentang terpilih.

export type RangeKey = "24j" | "7h" | "30h"

const HOUR = 3_600_000
const DAY = 24 * HOUR

export const RANGES: Record<RangeKey, { label: string; short: string; buckets: number; mode: "hour" | "day" }> = {
  "24j": { label: "24 jam terakhir", short: "24 jam", buckets: 24, mode: "hour" },
  "7h": { label: "7 hari terakhir", short: "7 hari", buckets: 7, mode: "day" },
  "30h": { label: "30 hari terakhir", short: "30 hari", buckets: 30, mode: "day" },
}

export function parseRange(value: string | undefined): RangeKey {
  return value === "7h" || value === "30h" ? value : "24j"
}

// Awal rentang & awal bucket pertama (jam bulat / tengah malam).
export function rangeStart(range: RangeKey, now: Date) {
  const r = RANGES[range]
  const first = new Date(now)
  if (r.mode === "hour") {
    first.setMinutes(0, 0, 0)
    return new Date(first.getTime() - (r.buckets - 1) * HOUR)
  }
  first.setHours(0, 0, 0, 0)
  first.setDate(first.getDate() - (r.buckets - 1))
  return first
}

export type Count = { label: string; count: number }

export type SecurityActivity = {
  since: Date
  total: number
  logins: number
  failedLogins: number
  logouts: number
  idleLogouts: number
  uniqueIps: number
  uniqueUsers: number
  buckets: HourBucket[]
  byAction: Count[]
  byModule: Count[]
  loginsByRole: Count[]
  browsers: Count[]
  systems: Count[]
  mobileLogins: number
  topIps: { ip: string; count: number; failed: number; users: number; lastUsername: string; lastAt: Date }[]
  failedByUsername: { username: string; count: number; exists: boolean; ips: number; lastIp: string | null; lastAt: Date }[]
  topUsers: Count[]
}

const ROLE_LABEL: Record<string, string> = { SUPER_ADMIN: "Super Admin", HR_ADMIN: "HR Admin", EMPLOYEE: "Pegawai" }

const ACTION_LABEL: Record<string, string> = {
  UPDATE: "Ubah data",
  CREATE: "Tambah data",
  DELETE: "Hapus data",
  DOWNLOAD: "Unduh",
  LOGIN: "Login",
  LOGOUT: "Logout",
  LOGIN_FAILED: "Login gagal",
  LOGOUT_IDLE: "Logout otomatis",
  GRANT_HR_ADMIN: "Beri akses HR",
  REVOKE_HR_ADMIN: "Cabut akses HR",
  ACTIVATE_USER: "Aktifkan akun",
  DEACTIVATE_USER: "Nonaktifkan akun",
  ENABLE_2FA: "Aktifkan 2FA",
  USE_2FA_RECOVERY_CODE: "Kode pemulihan 2FA",
  SECURITY_SCAN: "Scan keamanan",
  ARCHIVE: "Arsip data",
  RESTORE: "Pulihkan data",
}
export function actionLabel(action: string) {
  return ACTION_LABEL[action] ?? action
}

// Entitas log → nama modul yang dikenal pengguna.
const MODULE_RULES: [RegExp, string][] = [
  [/^HealthClaim/, "Klaim Kesehatan"],
  [/^(Payroll|Salary|EmployeeSalary)/, "Payroll"],
  [/(Request|^Izin|^Approval|^EmployeeLeaveBalance)/, "Izin & Cuti"],
  [/^(Attendance|WorkShift|WorkLocation|NationalHoliday)/, "Absensi"],
  [/^(Employee|Department|Position|OrgExternalNode|Certification)/, "Kepegawaian"],
  [/^Vehicle/, "Kendaraan Dinas"],
  [/^Library/, "Perpustakaan"],
  [/^Announcement/, "Pengumuman"],
  [/^(User|PasswordPolicy|SessionPolicy|LoginAppearance)/, "Akun & Keamanan"],
  [/^(Backup|DataArchive|System|IssueReport)/, "Sistem & Backup"],
  [/^Report/, "Laporan"],
]
function moduleOf(entityType: string) {
  return MODULE_RULES.find(([re]) => re.test(entityType))?.[1] ?? entityType
}

function browserOf(ua: string) {
  if (/Edg\//.test(ua)) return "Edge"
  if (/OPR\/|Opera/.test(ua)) return "Opera"
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet"
  if (/Firefox\//.test(ua)) return "Firefox"
  if (/Chrome\/|CriOS/.test(ua)) return "Chrome"
  if (/Safari\//.test(ua)) return "Safari"
  return "Lainnya"
}
function systemOf(ua: string) {
  if (/Windows/.test(ua)) return "Windows"
  if (/Android/.test(ua)) return "Android"
  if (/iPhone|iPad|iPod/.test(ua)) return "iOS"
  if (/Mac OS X|Macintosh/.test(ua)) return "macOS"
  if (/Linux/.test(ua)) return "Linux"
  return "Lainnya"
}

function tally(map: Map<string, number>, key: string) {
  map.set(key, (map.get(key) ?? 0) + 1)
}
function toCounts(map: Map<string, number>, take?: number): Count[] {
  const list = [...map.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
  return take ? list.slice(0, take) : list
}

export async function getSecurityActivity(range: RangeKey, now = new Date()): Promise<SecurityActivity> {
  const r = RANGES[range]
  const since = rangeStart(range, now)
  const bucketMs = r.mode === "hour" ? HOUR : DAY

  const [logs, users] = await Promise.all([
    prisma.activityLog.findMany({
      where: { createdAt: { gte: since } },
      select: { userId: true, username: true, action: true, entityType: true, ipAddress: true, userAgent: true, createdAt: true },
    }),
    prisma.user.findMany({ select: { id: true, username: true, role: { select: { name: true } } } }),
  ])
  const roleById = new Map(users.map((u) => [u.id, u.role.name as string]))
  const usernames = new Set(users.map((u) => u.username.toLowerCase()))

  const buckets: HourBucket[] = Array.from({ length: r.buckets }, (_, i) => {
    const start = new Date(since)
    if (r.mode === "hour") start.setTime(since.getTime() + i * HOUR)
    else start.setDate(since.getDate() + i)
    return { hourStart: start.toISOString(), count: 0, failed: 0 }
  })

  const byAction = new Map<string, number>()
  const byModule = new Map<string, number>()
  const loginsByRole = new Map<string, number>()
  const browsers = new Map<string, number>()
  const systems = new Map<string, number>()
  const ips = new Map<string, { count: number; failed: number; users: Set<string>; lastUsername: string; lastAt: Date }>()
  const failedUsers = new Map<string, { count: number; ips: Set<string>; lastIp: string | null; lastAt: Date }>()
  const perUser = new Map<string, number>()
  const activeUsers = new Set<number>()
  let logins = 0
  let failedLogins = 0
  let logouts = 0
  let idleLogouts = 0
  let mobileLogins = 0

  for (const log of logs) {
    const index =
      r.mode === "hour"
        ? Math.floor((log.createdAt.getTime() - since.getTime()) / bucketMs)
        : buckets.findLastIndex((b) => new Date(b.hourStart).getTime() <= log.createdAt.getTime())
    const bucket = buckets[Math.min(Math.max(index, 0), buckets.length - 1)]
    bucket.count++

    tally(byAction, actionLabel(log.action))
    if (log.entityType !== "Auth") tally(byModule, moduleOf(log.entityType))
    tally(perUser, log.username)

    if (log.ipAddress) {
      const e = ips.get(log.ipAddress) ?? { count: 0, failed: 0, users: new Set<string>(), lastUsername: log.username, lastAt: log.createdAt }
      e.count++
      e.users.add(log.username)
      if (log.createdAt >= e.lastAt) {
        e.lastAt = log.createdAt
        e.lastUsername = log.username
      }
      if (log.action === "LOGIN_FAILED") e.failed++
      ips.set(log.ipAddress, e)
    }

    switch (log.action) {
      case "LOGIN": {
        logins++
        if (log.userId) {
          activeUsers.add(log.userId)
          tally(loginsByRole, ROLE_LABEL[roleById.get(log.userId) ?? ""] ?? "Lainnya")
        }
        const ua = log.userAgent ?? ""
        tally(browsers, browserOf(ua))
        tally(systems, systemOf(ua))
        if (/Mobi|Android|iPhone|iPad/.test(ua)) mobileLogins++
        break
      }
      case "LOGIN_FAILED": {
        failedLogins++
        bucket.failed++
        const e = failedUsers.get(log.username) ?? { count: 0, ips: new Set<string>(), lastIp: null, lastAt: log.createdAt }
        e.count++
        if (log.ipAddress) e.ips.add(log.ipAddress)
        if (log.createdAt >= e.lastAt) {
          e.lastAt = log.createdAt
          e.lastIp = log.ipAddress
        }
        failedUsers.set(log.username, e)
        break
      }
      case "LOGOUT":
        logouts++
        break
      case "LOGOUT_IDLE":
        idleLogouts++
        break
    }
  }

  return {
    since,
    total: logs.length,
    logins,
    failedLogins,
    logouts,
    idleLogouts,
    uniqueIps: ips.size,
    uniqueUsers: activeUsers.size,
    buckets,
    byAction: toCounts(byAction, 8),
    byModule: toCounts(byModule, 8),
    loginsByRole: toCounts(loginsByRole),
    browsers: toCounts(browsers, 5),
    systems: toCounts(systems, 5),
    mobileLogins,
    topIps: [...ips.entries()]
      .map(([ip, e]) => ({ ip, count: e.count, failed: e.failed, users: e.users.size, lastUsername: e.lastUsername, lastAt: e.lastAt }))
      .sort((a, b) => b.failed - a.failed || b.count - a.count)
      .slice(0, 8),
    failedByUsername: [...failedUsers.entries()]
      .map(([username, e]) => ({
        username,
        count: e.count,
        exists: usernames.has(username.toLowerCase()),
        ips: e.ips.size,
        lastIp: e.lastIp,
        lastAt: e.lastAt,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    topUsers: toCounts(perUser, 6),
  }
}

// Kesehatan akun: akun aktif/nonaktif, wajib ganti password, dan akun
// "tidur" (aktif tapi tidak login 90 hari) — kandidat dinonaktifkan.
export const DORMANT_DAYS = 90

export async function getAccountHealth(now = new Date()) {
  const dormantSince = new Date(now.getTime() - DORMANT_DAYS * DAY)
  const [users, recentLogins] = await Promise.all([
    prisma.user.findMany({ select: { id: true, username: true, isActive: true, mustChangePassword: true, createdAt: true } }),
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { action: "LOGIN", userId: { not: null } },
      _max: { createdAt: true },
    }),
  ])
  const lastLogin = new Map(recentLogins.map((r) => [r.userId as number, r._max.createdAt]))
  const active = users.filter((u) => u.isActive)
  const dormant = active
    .filter((u) => {
      const last = lastLogin.get(u.id)
      return last ? last < dormantSince : u.createdAt < dormantSince
    })
    .map((u) => ({ username: u.username, lastLogin: lastLogin.get(u.id) ?? null }))
    .sort((a, b) => (a.lastLogin?.getTime() ?? 0) - (b.lastLogin?.getTime() ?? 0))

  return {
    active: active.length,
    inactive: users.length - active.length,
    mustChangePassword: active.filter((u) => u.mustChangePassword).length,
    neverLoggedIn: active.filter((u) => !lastLogin.has(u.id)).length,
    dormant,
  }
}

export function getServerInfo() {
  const mem = process.memoryUsage()
  return {
    appVersion: APP_VERSION,
    nodeVersion: process.version,
    platform: `${process.platform} ${process.arch}`,
    uptimeSeconds: Math.round(process.uptime()),
    rssBytes: mem.rss,
    heapUsedBytes: mem.heapUsed,
    heapTotalBytes: mem.heapTotal,
  }
}
