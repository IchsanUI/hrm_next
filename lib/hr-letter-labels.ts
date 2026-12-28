// Label & konstanta Administrasi SDM yang aman dipakai di client
// (docs/prd-hr-administration.md, Tahap 1: Surat Keterangan Kerja).

export type HrLetterStatusValue = "MENUNGGU" | "MENUNGGU_TTD" | "TERBIT" | "DITOLAK" | "DIBATALKAN"
export type HrLetterLanguageValue = "ID" | "EN"
export type HrLetterApprovalModeValue = "HR_ONLY" | "HR_THEN_SIGNER"

export const HR_LETTER_STATUS_LABEL: Record<HrLetterStatusValue, string> = {
  MENUNGGU: "Menunggu Diproses",
  MENUNGGU_TTD: "Menunggu Tanda Tangan",
  TERBIT: "Terbit",
  DITOLAK: "Ditolak",
  DIBATALKAN: "Dibatalkan",
}

export const HR_LETTER_STATUS_TONE: Record<HrLetterStatusValue, string> = {
  MENUNGGU: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  MENUNGGU_TTD: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  TERBIT: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  DITOLAK: "bg-red-500/15 text-red-700 dark:text-red-300",
  DIBATALKAN: "bg-muted text-muted-foreground",
}

export const HR_LETTER_LANGUAGE_LABEL: Record<HrLetterLanguageValue, string> = {
  ID: "Bahasa Indonesia",
  EN: "Bahasa Inggris",
}

export const HR_LETTER_APPROVAL_MODE_LABEL: Record<HrLetterApprovalModeValue, { title: string; description: string }> = {
  HR_ONLY: {
    title: "Cukup disetujui HR",
    description: "HR memproses pengajuan, surat langsung terbit dengan tanda tangan penandatangan.",
  },
  HR_THEN_SIGNER: {
    title: "HR lalu penandatangan",
    description: "HR memverifikasi, lalu penandatangan menyetujui di menu Dokumen Saya sebelum surat terbit.",
  },
}

export const SKK_PURPOSES = [
  { key: "KPR", id: "Pengajuan KPR/Kredit", en: "Mortgage/Loan Application" },
  { key: "VISA", id: "Pengajuan Visa", en: "Visa Application" },
  { key: "PENDIDIKAN", id: "Beasiswa/Pendidikan", en: "Scholarship/Education" },
  { key: "REKENING", id: "Pembukaan Rekening", en: "Bank Account Opening" },
  { key: "INSTANSI", id: "Administrasi Instansi Pemerintah", en: "Government Administration" },
  { key: "LAINNYA", id: "Lainnya", en: "Other" },
] as const

export type SkkPurposeKey = (typeof SKK_PURPOSES)[number]["key"]

export const SKK_PURPOSE_OTHER_MAX = 150
export const SKK_NOTE_MAX = 500
export const HR_LETTER_REASON_MAX = 500
// Pengajuan aktif (belum terbit/ditolak/dibatalkan) per pegawai.
export const SKK_MAX_ACTIVE_REQUESTS = 3

export const NUMBER_FORMAT_PLACEHOLDERS = ["{nomor}", "{bulan_romawi}", "{bulan}", "{tahun}"] as const

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"]

// Nomor surat dari format pengaturan. Bulan & tahun memakai zona waktu WIB.
export function buildHrLetterNumber(format: string, seq: number, date: Date) {
  const wib = new Date(date.getTime() + 7 * 3600_000)
  const month = wib.getUTCMonth()
  return format
    .replaceAll("{nomor}", String(seq).padStart(3, "0"))
    .replaceAll("{bulan_romawi}", ROMAN[month])
    .replaceAll("{bulan}", String(month + 1).padStart(2, "0"))
    .replaceAll("{tahun}", String(wib.getUTCFullYear()))
}
