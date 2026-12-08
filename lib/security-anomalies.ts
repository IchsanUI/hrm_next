import { prisma } from "@/lib/prisma"

// Deteksi anomali perilaku pengguna dari Log Aktivitas — dipakai Dashboard
// Super Admin. Semua aturan dihitung on-the-fly (tidak disimpan), jendela
// pengamatan 24 jam terakhir dengan riwayat 30 hari sebagai pembanding
// (mis. untuk "IP baru"). Ini indikator untuk ditinjau manusia, bukan vonis:
// tiap temuan menyebut alasan dan buktinya supaya mudah dicek di Log Aktivitas.

export type AnomalySeverity = "critical" | "warning" | "info"

export type AnomalyKind =
  | "FAILED_BURST"
  | "FAILED_THEN_SUCCESS"
  | "NEW_IP"
  | "MULTI_IP"
  | "OFF_HOURS"
  | "MASS_DELETE"
  | "MASS_DOWNLOAD"
  | "PRIVILEGE_CHANGE"
  | "RECOVERY_CODE"

export type Anomaly = {
  key: string
  kind: AnomalyKind
  severity: AnomalySeverity
  username: string
  title: string
  detail: string
  at: Date
}

export const ANOMALY_KIND_LABEL: Record<AnomalyKind, string> = {
  FAILED_BURST: "Login gagal berulang",
  FAILED_THEN_SUCCESS: "Berhasil setelah banyak gagal",
  NEW_IP: "Login dari IP baru",
  MULTI_IP: "Banyak IP berbeda",
  OFF_HOURS: "Login di luar jam kerja",
  MASS_DELETE: "Penghapusan massal",
  MASS_DOWNLOAD: "Unduhan massal",
  PRIVILEGE_CHANGE: "Perubahan hak akses",
  RECOVERY_CODE: "Kode pemulihan 2FA dipakai",
}

// Ambang batas — sengaja konservatif supaya dashboard tidak penuh alarm palsu.
const FAILED_BURST_WARN = 3
const FAILED_BURST_CRITICAL = 5
const FAILED_THEN_SUCCESS_MIN = 3
const FAILED_THEN_SUCCESS_WINDOW_MS = 60 * 60 * 1000
const MULTI_IP_MIN = 3
const MASS_DELETE_MIN = 10
const MASS_DOWNLOAD_MIN = 30
const NEW_IP_MIN_HISTORY = 3 // akun baru (riwayat login sedikit) tidak dinilai "IP baru"
const OFF_HOURS_START = 22 // 22.00 – 05.00 WIB
const OFF_HOURS_END = 5

const PRIVILEGE_ACTIONS = new Set(["GRANT_HR_ADMIN", "REVOKE_HR_ADMIN", "ACTIVATE_USER", "DEACTIVATE_USER"])
const PRIVILEGE_LABEL: Record<string, string> = {
  GRANT_HR_ADMIN: "memberi akses HR Admin",
  REVOKE_HR_ADMIN: "mencabut akses HR Admin",
  ACTIVATE_USER: "mengaktifkan akun",
  DEACTIVATE_USER: "menonaktifkan akun",
}

const SEVERITY_ORDER: Record<AnomalySeverity, number> = { critical: 0, warning: 1, info: 2 }

function jakartaHour(d: Date) {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Jakarta" }).format(d)) % 24
}

function timeLabel(d: Date) {
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })
}

export async function detectUserAnomalies(
  now = new Date(),
  since = new Date(now.getTime() - 24 * 60 * 60 * 1000),
  windowLabel = "24 jam"
): Promise<Anomaly[]> {
  // Pembanding "IP baru": 30 hari SEBELUM awal jendela pengamatan.
  const historySince = new Date(since.getTime() - 30 * 24 * 60 * 60 * 1000)

  const [recent, loginHistory] = await Promise.all([
    prisma.activityLog.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
      select: { userId: true, username: true, action: true, description: true, ipAddress: true, createdAt: true },
    }),
    prisma.activityLog.findMany({
      where: { action: "LOGIN", createdAt: { gte: historySince, lt: since }, userId: { not: null } },
      select: { userId: true, ipAddress: true },
    }),
  ])

  const anomalies: Anomaly[] = []

  // Riwayat IP per akun (30 hari sebelum jendela pengamatan).
  const knownIps = new Map<number, Set<string>>()
  const historyCount = new Map<number, number>()
  for (const h of loginHistory) {
    const id = h.userId as number
    historyCount.set(id, (historyCount.get(id) ?? 0) + 1)
    if (h.ipAddress) {
      if (!knownIps.has(id)) knownIps.set(id, new Set())
      knownIps.get(id)!.add(h.ipAddress)
    }
  }

  type PerUser = {
    username: string
    failed: Date[]
    loginIps: Map<string, Date>
    deletes: Date[]
    downloads: Date[]
  }
  const perUser = new Map<string, PerUser>()
  const get = (username: string) => {
    let u = perUser.get(username)
    if (!u) {
      u = { username, failed: [], loginIps: new Map(), deletes: [], downloads: [] }
      perUser.set(username, u)
    }
    return u
  }
  const reportedNewIp = new Set<string>()

  for (const log of recent) {
    const u = get(log.username)
    switch (log.action) {
      case "LOGIN_FAILED":
        u.failed.push(log.createdAt)
        break
      case "LOGIN": {
        if (log.ipAddress) u.loginIps.set(log.ipAddress, log.createdAt)

        const recentFails = u.failed.filter((t) => log.createdAt.getTime() - t.getTime() <= FAILED_THEN_SUCCESS_WINDOW_MS)
        if (recentFails.length >= FAILED_THEN_SUCCESS_MIN) {
          anomalies.push({
            key: `fts-${log.username}-${log.createdAt.getTime()}`,
            kind: "FAILED_THEN_SUCCESS",
            severity: "warning",
            username: log.username,
            title: ANOMALY_KIND_LABEL.FAILED_THEN_SUCCESS,
            detail: `Berhasil login pukul ${timeLabel(log.createdAt)} setelah ${recentFails.length}× gagal dalam 1 jam${log.ipAddress ? ` (IP ${log.ipAddress})` : ""}.`,
            at: log.createdAt,
          })
        }

        if (log.userId && log.ipAddress && (historyCount.get(log.userId) ?? 0) >= NEW_IP_MIN_HISTORY) {
          const dedupe = `${log.userId}-${log.ipAddress}`
          if (!knownIps.get(log.userId)?.has(log.ipAddress) && !reportedNewIp.has(dedupe)) {
            reportedNewIp.add(dedupe)
            anomalies.push({
              key: `nip-${dedupe}`,
              kind: "NEW_IP",
              severity: "info",
              username: log.username,
              title: ANOMALY_KIND_LABEL.NEW_IP,
              detail: `IP ${log.ipAddress} belum pernah dipakai akun ini dalam 30 hari sebelumnya.`,
              at: log.createdAt,
            })
          }
        }

        const hour = jakartaHour(log.createdAt)
        if (hour >= OFF_HOURS_START || hour < OFF_HOURS_END) {
          anomalies.push({
            key: `off-${log.username}-${log.createdAt.getTime()}`,
            kind: "OFF_HOURS",
            severity: "info",
            username: log.username,
            title: ANOMALY_KIND_LABEL.OFF_HOURS,
            detail: `Login pukul ${timeLabel(log.createdAt)} WIB${log.ipAddress ? ` dari IP ${log.ipAddress}` : ""}.`,
            at: log.createdAt,
          })
        }
        break
      }
      case "DELETE":
        u.deletes.push(log.createdAt)
        break
      case "DOWNLOAD":
        u.downloads.push(log.createdAt)
        break
      case "USE_2FA_RECOVERY_CODE":
        anomalies.push({
          key: `rc-${log.username}-${log.createdAt.getTime()}`,
          kind: "RECOVERY_CODE",
          severity: "warning",
          username: log.username,
          title: ANOMALY_KIND_LABEL.RECOVERY_CODE,
          detail: "Login memakai kode pemulihan, bukan aplikasi autentikator. Pastikan memang pemilik akun.",
          at: log.createdAt,
        })
        break
      default:
        if (PRIVILEGE_ACTIONS.has(log.action)) {
          anomalies.push({
            key: `prv-${log.username}-${log.createdAt.getTime()}`,
            kind: "PRIVILEGE_CHANGE",
            severity: "info",
            username: log.username,
            title: ANOMALY_KIND_LABEL.PRIVILEGE_CHANGE,
            detail: `${log.username} ${PRIVILEGE_LABEL[log.action] ?? log.action}: ${log.description}`,
            at: log.createdAt,
          })
        }
    }
  }

  for (const u of perUser.values()) {
    if (u.failed.length >= FAILED_BURST_WARN) {
      anomalies.push({
        key: `fb-${u.username}`,
        kind: "FAILED_BURST",
        severity: u.failed.length >= FAILED_BURST_CRITICAL ? "critical" : "warning",
        username: u.username,
        title: ANOMALY_KIND_LABEL.FAILED_BURST,
        detail: `${u.failed.length}× login gagal dalam ${windowLabel}.`,
        at: u.failed[u.failed.length - 1],
      })
    }
    if (u.loginIps.size >= MULTI_IP_MIN) {
      anomalies.push({
        key: `mip-${u.username}`,
        kind: "MULTI_IP",
        severity: "warning",
        username: u.username,
        title: ANOMALY_KIND_LABEL.MULTI_IP,
        detail: `Login dari ${u.loginIps.size} IP berbeda dalam ${windowLabel}: ${[...u.loginIps.keys()].slice(0, 4).join(", ")}.`,
        at: [...u.loginIps.values()].sort((a, b) => b.getTime() - a.getTime())[0],
      })
    }
    if (u.deletes.length >= MASS_DELETE_MIN) {
      anomalies.push({
        key: `del-${u.username}`,
        kind: "MASS_DELETE",
        severity: "critical",
        username: u.username,
        title: ANOMALY_KIND_LABEL.MASS_DELETE,
        detail: `${u.deletes.length} penghapusan data dalam ${windowLabel}.`,
        at: u.deletes[u.deletes.length - 1],
      })
    }
    if (u.downloads.length >= MASS_DOWNLOAD_MIN) {
      anomalies.push({
        key: `dl-${u.username}`,
        kind: "MASS_DOWNLOAD",
        severity: "warning",
        username: u.username,
        title: ANOMALY_KIND_LABEL.MASS_DOWNLOAD,
        detail: `${u.downloads.length} unduhan file/laporan dalam ${windowLabel}.`,
        at: u.downloads[u.downloads.length - 1],
      })
    }
  }

  return anomalies.sort(
    (a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.at.getTime() - a.at.getTime()
  )
}

// Log keamanan terbaru: autentikasi & perubahan hak akses/akun.
const SECURITY_ACTIONS = [
  "LOGIN",
  "LOGIN_FAILED",
  "LOGOUT",
  "LOGOUT_IDLE",
  "GRANT_HR_ADMIN",
  "REVOKE_HR_ADMIN",
  "ACTIVATE_USER",
  "DEACTIVATE_USER",
  "ENABLE_2FA",
  "USE_2FA_RECOVERY_CODE",
  "SECURITY_SCAN",
  "DELETE",
]

export async function getRecentSecurityLogs(take = 10) {
  return prisma.activityLog.findMany({
    where: { action: { in: SECURITY_ACTIONS } },
    orderBy: { createdAt: "desc" },
    take,
    select: { id: true, username: true, action: true, description: true, ipAddress: true, createdAt: true },
  })
}
