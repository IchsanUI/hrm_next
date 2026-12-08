// Label & batas Pengumuman (docs/prd-pengumuman.md). Aman diimpor dari komponen klien.

export const ANNOUNCEMENT_CATEGORIES = [
  "PEMBARUAN_SISTEM",
  "PEMELIHARAAN",
  "KEPEGAWAIAN",
  "UMUM",
  "MENDESAK",
] as const
export type AnnouncementCategoryValue = (typeof ANNOUNCEMENT_CATEGORIES)[number]

export const ANNOUNCEMENT_CATEGORY_LABEL: Record<AnnouncementCategoryValue, string> = {
  PEMBARUAN_SISTEM: "Pembaruan Sistem",
  PEMELIHARAAN: "Pemeliharaan",
  KEPEGAWAIAN: "Kepegawaian",
  UMUM: "Umum",
  MENDESAK: "Mendesak",
}

export const ANNOUNCEMENT_CATEGORY_HINT: Record<AnnouncementCategoryValue, string> = {
  PEMBARUAN_SISTEM: "Versi baru atau fitur baru HRIS",
  PEMELIHARAAN: "Jadwal sistem tidak bisa diakses",
  KEPEGAWAIAN: "Aturan, SK, jadwal cuti bersama",
  UMUM: "Kegiatan kantor dan informasi lain",
  MENDESAK: "Perlu segera diketahui",
}

// Kelas warna lencana kategori (satu hue per kategori, kalem).
export const ANNOUNCEMENT_CATEGORY_STYLE: Record<AnnouncementCategoryValue, string> = {
  PEMBARUAN_SISTEM: "bg-primary/10 text-primary",
  PEMELIHARAAN: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400",
  KEPEGAWAIAN: "bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-400",
  UMUM: "bg-muted text-muted-foreground",
  MENDESAK: "bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-400",
}

export const ANNOUNCEMENT_AUDIENCES = ["SEMUA", "BAGIAN", "ORANG"] as const
export type AnnouncementAudienceValue = (typeof ANNOUNCEMENT_AUDIENCES)[number]
export const ANNOUNCEMENT_AUDIENCE_LABEL: Record<AnnouncementAudienceValue, string> = {
  SEMUA: "Semua pengguna",
  BAGIAN: "Bagian tertentu",
  ORANG: "Orang tertentu",
}
export const ANNOUNCEMENT_AUDIENCE_HINT: Record<AnnouncementAudienceValue, string> = {
  SEMUA: "Seluruh akun aktif",
  BAGIAN: "Semua pegawai aktif di bagian yang dipilih",
  ORANG: "Pegawai yang ditunjuk satu per satu",
}

export type AnnouncementStatusValue = "DRAF" | "TERJADWAL" | "TERBIT" | "DITARIK"
export const ANNOUNCEMENT_STATUS_LABEL: Record<AnnouncementStatusValue, string> = {
  DRAF: "Draf",
  TERJADWAL: "Terjadwal",
  TERBIT: "Terbit",
  DITARIK: "Ditarik",
}

export const ANNOUNCEMENT_LIMITS = {
  titleMax: 200,
  bodyMax: 5000,
  senderUnitMax: 100,
  maxPdf: 3,
  maxImages: 6,
  pdfMaxBytes: 10 * 1024 * 1024,
  imageMaxBytes: 5 * 1024 * 1024,
  // Server Action/route dibatasi ±12 MB — total berkas baru per simpan.
  totalMaxBytes: 11 * 1024 * 1024,
} as const

// Pegawai melihat arsip pengumuman 3 bulan terakhir; sesudahnya disembunyikan
// dari pegawai (tetap disimpan dan terlihat oleh admin).
export const ANNOUNCEMENT_ARCHIVE_MONTHS = 3

// Jadwal tayang minimal sekian menit dari sekarang (memberi waktu penjadwal berjalan).
export const ANNOUNCEMENT_MIN_SCHEDULE_MINUTES = 2
// Pengingat "belum membaca" paling sering sekali per sekian jam per pengumuman.
export const ANNOUNCEMENT_REMINDER_COOLDOWN_HOURS = 24
