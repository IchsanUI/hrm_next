import type { HrLetterApprovalMode, Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { parseMenuAccess } from "@/lib/hr-menu-access"
import { buildHrLetterNumber, SKK_PURPOSES, type HrLetterLanguageValue } from "@/lib/hr-letter-labels"

// Logika Administrasi SDM — docs/prd-hr-administration.md (Tahap 1: SKK).

export const SKK_MENU_KEY = "administrasi.skk"
export const HR_LETTER_SETTINGS_MENU_KEY = "administrasi.pengaturan"

type SessionUser = { role?: string | null; menuAccess?: string[] | null; employeeId?: number | null }

export function canManageSkk(user: SessionUser | null | undefined) {
  return user?.role === "SUPER_ADMIN" || (user?.role === "HR_ADMIN" && !!user.menuAccess?.includes(SKK_MENU_KEY))
}

export function canManageHrLetterSettings(user: SessionUser | null | undefined) {
  return (
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "HR_ADMIN" && !!user.menuAccess?.includes(HR_LETTER_SETTINGS_MENU_KEY))
  )
}

export type HrLetterSettingsData = {
  signerEmployeeId: number | null
  signerTitle: string
  signerTitleEn: string
  numberFormat: string
  validityMonths: number
  approvalMode: HrLetterApprovalMode
}

export async function getHrLetterSettings(): Promise<HrLetterSettingsData> {
  const s = await prisma.hrLetterSettings.findUnique({ where: { id: 1 } })
  return {
    signerEmployeeId: s?.skkSignerEmployeeId ?? null,
    signerTitle: s?.skkSignerTitle ?? "Kepala Bagian SDM",
    signerTitleEn: s?.skkSignerTitleEn ?? "Head of Human Resources Division",
    numberFormat: s?.skkNumberFormat ?? "{nomor}/SKK/SDM/{bulan_romawi}/{tahun}",
    validityMonths: s?.skkValidityMonths ?? 3,
    approvalMode: s?.skkApprovalMode ?? "HR_ONLY",
  }
}

// Data pegawai yang dibekukan di surat saat terbit.
export type HrLetterSnapshot = {
  fullName: string
  employeeNumber: string
  position: string
  department: string
  employmentStatus: string
  startDate: string // YYYY-MM-DD
}

export async function buildEmployeeSnapshot(employeeId: number): Promise<HrLetterSnapshot | null> {
  const e = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: {
      fullName: true,
      employeeNumber: true,
      startDate: true,
      position: { select: { name: true } },
      department: { select: { name: true } },
      employmentStatus: { select: { name: true } },
    },
  })
  if (!e) return null
  return {
    fullName: e.fullName,
    employeeNumber: e.employeeNumber,
    position: e.position.name,
    department: e.department.name,
    employmentStatus: e.employmentStatus.name,
    startDate: e.startDate.toISOString().slice(0, 10),
  }
}

export function parseSnapshot(value: Prisma.JsonValue | null): HrLetterSnapshot | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const v = value as Record<string, unknown>
  if (typeof v.fullName !== "string") return null
  return v as unknown as HrLetterSnapshot
}

export function purposeLabel(key: string, customText: string, language: HrLetterLanguageValue) {
  if (key === "LAINNYA") return customText
  const p = SKK_PURPOSES.find((x) => x.key === key)
  if (!p) return customText
  return language === "EN" ? p.en : p.id
}

const STATUS_EN: Record<string, string> = {
  Tetap: "Permanent Employee",
  Kontrak: "Contract Employee",
  Percobaan: "Probationary Employee",
  Magang: "Intern",
}

export function employmentStatusText(name: string, language: HrLetterLanguageValue) {
  if (language === "EN") return STATUS_EN[name] ?? name
  return /^pegawai/i.test(name) ? name : `Pegawai ${name}`
}

// Masa kerja dalam tahun & bulan penuh, dihitung sampai tanggal terbit.
export function lengthOfService(startIso: string, until: Date, language: HrLetterLanguageValue) {
  const start = new Date(`${startIso}T00:00:00Z`)
  const end = new Date(until.getTime() + 7 * 3600_000)
  let months = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth())
  if (end.getUTCDate() < start.getUTCDate()) months -= 1
  months = Math.max(0, months)
  const years = Math.floor(months / 12)
  const rest = months % 12
  if (language === "EN") {
    const parts = []
    if (years) parts.push(`${years} year${years > 1 ? "s" : ""}`)
    if (rest || !years) parts.push(`${rest} month${rest === 1 ? "" : "s"}`)
    return parts.join(" ")
  }
  const parts = []
  if (years) parts.push(`${years} tahun`)
  if (rest || !years) parts.push(`${rest} bulan`)
  return parts.join(" ")
}

export function addMonthsUtcDate(date: Date, months: number) {
  const wib = new Date(date.getTime() + 7 * 3600_000)
  const d = new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth() + months, wib.getUTCDate()))
  // 31 Jan + 1 bulan → akhir Februari, bukan 3 Maret.
  if (d.getUTCDate() !== wib.getUTCDate()) d.setUTCDate(0)
  return d
}

export function formatLetterDate(date: Date, language: HrLetterLanguageValue, opts: { utc?: boolean } = {}) {
  return date.toLocaleDateString(language === "EN" ? "en-GB" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: opts.utc ? "UTC" : "Asia/Jakarta",
  })
}

// Terbitkan surat: ambil nomor berurut (per jenis + tahun, di dalam transaksi
// supaya aman dari penerbitan bersamaan), bekukan data pegawai, hitung masa
// berlaku. Dipanggil HR (alur HR_ONLY) atau penandatangan (HR_THEN_SIGNER).
export async function issueHrLetter(
  letterId: number,
  opts: {
    fromStatus: ("MENUNGGU" | "MENUNGGU_TTD")[]
    processedByUserId?: number
    signer?: { employeeId: number; name: string; title: string; titleEn: string }
    markSigned?: boolean
  }
) {
  const settings = await getHrLetterSettings()
  return prisma.$transaction(async (tx) => {
    const letter = await tx.hrLetter.findUnique({ where: { id: letterId } })
    if (!letter || !opts.fromStatus.includes(letter.status as "MENUNGGU" | "MENUNGGU_TTD")) {
      throw new Error("Status surat sudah berubah. Muat ulang halaman.")
    }
    const now = new Date()
    const year = Number(buildHrLetterNumber("{tahun}", 0, now))
    const counter = await tx.hrLetterCounter.upsert({
      where: { type_year: { type: letter.type, year } },
      create: { type: letter.type, year, lastSeq: 1 },
      update: { lastSeq: { increment: 1 } },
    })
    const snapshot = await buildEmployeeSnapshot(letter.employeeId)
    if (!snapshot) throw new Error("Data pegawai tidak ditemukan.")
    return tx.hrLetter.update({
      where: { id: letter.id },
      data: {
        status: "TERBIT",
        letterNumber: buildHrLetterNumber(settings.numberFormat, counter.lastSeq, now),
        sequence: counter.lastSeq,
        year,
        issuedAt: now,
        validUntil: addMonthsUtcDate(now, settings.validityMonths),
        snapshot,
        ...(opts.signer
          ? {
              signerEmployeeId: opts.signer.employeeId,
              signerName: opts.signer.name,
              signerTitle: opts.signer.title,
              signerTitleEn: opts.signer.titleEn,
            }
          : {}),
        ...(opts.processedByUserId ? { processedByUserId: opts.processedByUserId, processedAt: now } : {}),
        ...(opts.markSigned ? { signedAt: now } : {}),
      },
    })
  })
}

// Penandatangan aktif dari pengaturan (nama diambil dari data pegawai).
export async function getConfiguredSigner(settings?: HrLetterSettingsData) {
  const s = settings ?? (await getHrLetterSettings())
  if (!s.signerEmployeeId) return null
  const e = await prisma.employee.findUnique({
    where: { id: s.signerEmployeeId },
    select: { id: true, fullName: true, isActive: true, isDeleted: true, signatureUrl: true },
  })
  if (!e || !e.isActive || e.isDeleted) return null
  return { employeeId: e.id, name: e.fullName, title: s.signerTitle, titleEn: s.signerTitleEn, hasSignature: !!e.signatureUrl }
}

// Akun yang menerima notifikasi pengajuan SKK baru.
export async function getSkkManagerUserIds() {
  const users = await prisma.user.findMany({
    where: { isActive: true, role: { name: { in: ["SUPER_ADMIN", "HR_ADMIN"] } } },
    select: { id: true, menuAccess: true, role: { select: { name: true } } },
  })
  return users
    .filter((u) => u.role.name === "SUPER_ADMIN" || parseMenuAccess(u.menuAccess).includes(SKK_MENU_KEY))
    .map((u) => u.id)
}

export async function userIdForEmployee(employeeId: number) {
  const u = await prisma.user.findUnique({ where: { employeeId }, select: { id: true, isActive: true } })
  return u?.isActive ? u.id : null
}
