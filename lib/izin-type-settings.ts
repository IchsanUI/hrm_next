import { redirect } from "next/navigation"

import { prisma } from "@/lib/prisma"
import { LEAVE_TYPES } from "@/lib/leave-types"
import {
  IZIN_TYPES_WITH_CUTOFF,
  IZIN_TYPES_WITH_NEXT_DAY_OPTION,
  LATE_REASON_MIN_LENGTH,
  type IzinTypeSettingRow,
  type LateSubmissionContext,
} from "@/lib/izin-type-settings-constants"

export type { IzinTypeSettingRow }

// Default "Mengurangi Tunjangan Kehadiran" per jenis izin kalau admin belum
// pernah mengatur (reducesAttendanceAllowance masih null di DB) — SENGAJA
// disamakan dengan perilaku hardcode lama sebelum fitur toggle ini ada,
// supaya migrasi ini tidak diam-diam mengubah hasil payroll. Dua
// pengecualian (CUTI_BERSALIN, CUTI_KHUSUS_HAJI_UMROH) adalah PERBAIKAN BUG
// — sebelumnya 2 jenis ini tidak dicek sama sekali di
// computeAttendanceAllowanceDays sehingga diam-diam jatuh ke kategori
// Mangkir, padahal deskripsinya sendiri di lib/leave-types.ts bilang "gaji
// penuh". Jenis izin di luar daftar ini (bukan full-day absence) tidak
// relevan, defaultnya tidak pernah dipakai.
const ATTENDANCE_ALLOWANCE_REDUCTION_DEFAULTS: Record<string, boolean> = {
  IZIN_CUTI: false,
  IZIN_SAKIT: false,
  DISPENSASI: false,
  IZIN_ABSEN_LUAR_KANTOR: false,
  CUTI_BESAR: true,
  CUTI_DI_LUAR_TANGGUNGAN: true,
  IZIN_PULANG_CEPAT: true,
  CUTI_BERSALIN: false,
  CUTI_KHUSUS_HAJI_UMROH: false,
}

// Baris yang belum pernah diatur admin dianggap default: aktif, tanpa batas
// jam, tanpa batas bulanan — supaya menambah jenis izin baru di
// lib/leave-types.ts tidak perlu migrasi data tambahan.
function defaultSetting(leaveType: string): IzinTypeSettingRow {
  return {
    leaveType,
    isActive: true,
    submissionCutoffTime: null,
    lateSubmissionMode: "KUNCI",
    submissionLimitPerMonth: null,
    reducesAttendanceAllowance: ATTENDANCE_ALLOWANCE_REDUCTION_DEFAULTS[leaveType] ?? false,
  }
}

// Dipakai halaman Pengaturan Izin — satu baris per entri LEAVE_TYPES,
// digabung dengan data tersimpan (kalau ada).
export async function getIzinTypeSettings(): Promise<IzinTypeSettingRow[]> {
  const rows = await prisma.izinTypeSetting.findMany()
  const byLeaveType = new Map(rows.map((r) => [r.leaveType, r]))
  return LEAVE_TYPES.map((t) => {
    const row = byLeaveType.get(t.value)
    const fallback = defaultSetting(t.value)
    if (!row) return fallback
    return {
      leaveType: row.leaveType,
      isActive: row.isActive,
      submissionCutoffTime: row.submissionCutoffTime,
      lateSubmissionMode: row.lateSubmissionMode,
      submissionLimitPerMonth: row.submissionLimitPerMonth,
      // null di DB = admin belum pernah atur field ini secara eksplisit —
      // pakai default per-jenis, BUKAN default universal.
      reducesAttendanceAllowance: row.reducesAttendanceAllowance ?? fallback.reducesAttendanceAllowance,
    }
  })
}

function parseCutoffToday(cutoff: string, now: Date): Date {
  const [h, m] = cutoff.split(":").map(Number)
  const result = new Date(now)
  result.setHours(h, m, 0, 0)
  return result
}

// Hitung berapa kali pegawai ini SUDAH mengajukan tipe izin ini di bulan
// kalender `now` (dihitung dari createdAt, semua status — termasuk yang
// masih PENDING/ditolak — biar batasnya soal "berapa kali mengajukan",
// bukan "berapa kali disetujui"). Cuma didukung buat jenis izin yang
// modelnya sudah dipetakan di sini — lihat IZIN_TYPES_WITH_MONTHLY_LIMIT.
async function countSubmissionsThisMonth(
  leaveType: string,
  employeeId: number,
  now: Date
): Promise<number | null> {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
  const createdAtThisMonth = { employeeId, createdAt: { gte: monthStart, lte: monthEnd } }

  switch (leaveType) {
    case "IZIN_ABSEN_LUAR_KANTOR":
      return prisma.offSiteAttendanceRequest.count({ where: createdAtThisMonth })
    case "IZIN_TIDAK_ABSEN":
      return prisma.attendanceStatementRequest.count({ where: createdAtThisMonth })
    default:
      return null // belum ada mapping model — batasnya diam-diam tidak ditegakkan
  }
}

// Jenis izin yang dinonaktifkan Admin (baris tanpa pengaturan = aktif).
export async function getInactiveIzinTypes(): Promise<Set<string>> {
  const rows = await prisma.izinTypeSetting.findMany({ where: { isActive: false }, select: { leaveType: true } })
  return new Set(rows.map((r) => r.leaveType))
}

// Dipanggil di halaman formulir pengajuan: jenis izin nonaktif tidak
// ditampilkan ke pegawai, jadi URL langsung pun dikembalikan ke daftar.
export async function redirectIfIzinTypeInactive(leaveType: string) {
  if ((await getInactiveIzinTypes()).has(leaveType)) redirect("/pegawai/ajukan-izin")
}

// Dipanggil dari tiap createXxxRequestAction sebelum insert — null berarti
// boleh lanjut, string berarti alasan kenapa pengajuan harus ditolak.
export async function getIzinTypeBlockReason(
  leaveType: string,
  employeeId: number,
  now: Date = new Date()
): Promise<string | null> {
  const setting = await prisma.izinTypeSetting.findUnique({ where: { leaveType } })
  if (!setting) return null

  if (!setting.isActive) {
    return "Jenis izin ini sedang dinonaktifkan oleh Admin. Hubungi HR/Admin untuk informasi lebih lanjut."
  }

  // Hanya mode KUNCI yang menolak; mode lain tetap menerima (lihat
  // resolveLateSubmission — pengajuan ditandai terlambat / dibatasi tanggalnya).
  if (setting.submissionCutoffTime && setting.lateSubmissionMode === "KUNCI") {
    const cutoff = parseCutoffToday(setting.submissionCutoffTime, now)
    if (now.getTime() > cutoff.getTime()) {
      return `Batas pengajuan hari ini sudah lewat pukul ${setting.submissionCutoffTime}. Silakan ajukan lagi besok.`
    }
  }

  if (setting.submissionLimitPerMonth !== null) {
    const usedCount = await countSubmissionsThisMonth(leaveType, employeeId, now)
    if (usedCount !== null && usedCount >= setting.submissionLimitPerMonth) {
      return `Batas pengajuan jenis izin ini sudah tercapai (maks. ${setting.submissionLimitPerMonth}x per bulan). Silakan ajukan lagi bulan depan atau hubungi HR/Admin.`
    }
  }

  return null
}

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`
}

// Untuk halaman form: kalau batas jam hari ini SUDAH lewat dan jenis izinnya
// tidak dikunci, kembalikan konteksnya (form menampilkan peringatan + kolom
// alasan / membatasi tanggal). null = batas belum lewat / tidak ada batas /
// mode KUNCI (yang ditangani getIzinTypeBlockReason).
export async function getLateSubmissionContext(
  leaveType: string,
  now: Date = new Date()
): Promise<LateSubmissionContext | null> {
  if (!IZIN_TYPES_WITH_CUTOFF.has(leaveType)) return null
  const setting = await prisma.izinTypeSetting.findUnique({ where: { leaveType } })
  if (!setting?.isActive || !setting.submissionCutoffTime || setting.lateSubmissionMode === "KUNCI") return null
  if (now.getTime() <= parseCutoffToday(setting.submissionCutoffTime, now).getTime()) return null
  // TANGGAL_BESOK hanya berlaku untuk jenis yang punya pilihan tanggal.
  // (Pengaturan tidak mengizinkan kombinasi ini; kalau tetap ada, perlakukan
  // sebagai "tandai terlambat" supaya form tidak buntu.)
  const mode =
    setting.lateSubmissionMode === "TANGGAL_BESOK" && !IZIN_TYPES_WITH_NEXT_DAY_OPTION.has(leaveType)
      ? "TANDAI_TERLAMBAT"
      : setting.lateSubmissionMode
  return { mode, cutoffTime: setting.submissionCutoffTime }
}

// Dipanggil server action SETELAH getIzinTypeBlockReason lolos: menentukan
// apakah pengajuan ini "terlambat diajukan" dan memvalidasinya sesuai mode.
// requestedDate = tanggal mulai yang dipilih pegawai (yyyy-mm-dd) untuk jenis
// yang punya pilihan tanggal (Lembur, Sakit); kosong untuk yang same-day.
export async function resolveLateSubmission(
  leaveType: string,
  input: { lateReason?: string | null; requestedDate?: string | null },
  now: Date = new Date()
): Promise<{ error: string } | { lateSubmitted: boolean; lateSubmissionReason: string | null }> {
  const setting = IZIN_TYPES_WITH_CUTOFF.has(leaveType)
    ? await prisma.izinTypeSetting.findUnique({ where: { leaveType } })
    : null
  const cutoffPassed =
    !!setting?.isActive &&
    !!setting.submissionCutoffTime &&
    now.getTime() > parseCutoffToday(setting.submissionCutoffTime, now).getTime()
  if (!setting || !cutoffPassed || setting.lateSubmissionMode === "KUNCI") {
    return { lateSubmitted: false, lateSubmissionReason: null }
  }

  if (setting.lateSubmissionMode === "TANGGAL_BESOK" && IZIN_TYPES_WITH_NEXT_DAY_OPTION.has(leaveType)) {
    const requested = (input.requestedDate ?? "").slice(0, 10)
    if (!requested || requested <= localDateValue(now)) {
      return {
        error: `Batas pengajuan hari ini sudah lewat pukul ${setting.submissionCutoffTime}. Pilih tanggal mulai besok atau setelahnya.`,
      }
    }
    return { lateSubmitted: false, lateSubmissionReason: null }
  }

  const reason = (input.lateReason ?? "").trim()
  if (reason.length < LATE_REASON_MIN_LENGTH) {
    return {
      error: `Batas pengajuan hari ini sudah lewat pukul ${setting.submissionCutoffTime}. Isi alasan terlambat mengajukan (minimal ${LATE_REASON_MIN_LENGTH} karakter).`,
    }
  }
  return { lateSubmitted: true, lateSubmissionReason: reason.slice(0, 1000) }
}
