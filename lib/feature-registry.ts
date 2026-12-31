// Daftar fitur pegawai yang bisa dinonaktifkan sementara oleh SuperAdmin
// (docs/prd-penonaktifan-fitur.md). Modul ini murni (tanpa database) supaya
// bisa dipakai di proxy, server, maupun komponen client.
//
// Menu inti SENGAJA tidak ada di sini (Dashboard, Profil Saya, Pengaturan Akun,
// Aktivitas Login, Pusat Bantuan, Laporkan Kendala) — pegawai tidak boleh
// terkunci dari akunnya sendiri atau tidak bisa melapor.

import type { NavEntry, NavLink, NavSubItem } from "@/components/dashboard-nav"

export type FeatureStatusValue = "AKTIF" | "PENGEMBANGAN" | "PEMELIHARAAN"
export type LockedStatus = Exclude<FeatureStatusValue, "AKTIF">

export type FeatureDef = {
  key: string
  label: string
  // Awalan URL milik fitur (halaman + sub-halaman). Yang pertama = halaman utama.
  paths: string[]
  // Peringatan dampak saat dinonaktifkan (PRD bagian 7).
  warning?: string
}

export const FEATURES: FeatureDef[] = [
  {
    key: "ajukan-izin",
    label: "Ajukan Izin",
    paths: ["/pegawai/ajukan-izin"],
    warning:
      "Pegawai tidak bisa mengajukan izin apa pun, termasuk izin harian (terlambat, pulang cepat, meninggalkan kantor) yang harus diajukan hari itu juga.",
  },
  { key: "riwayat-izin", label: "Riwayat Izin", paths: ["/pegawai/riwayat-izin"] },
  {
    key: "klaim-kesehatan",
    label: "Klaim Kesehatan",
    paths: ["/pegawai/klaim-kesehatan", "/pegawai/pemeriksaan-klaim", "/pegawai/pembayaran-klaim"],
  },
  { key: "slip-gaji", label: "Slip Gaji", paths: ["/pegawai/slip-gaji"] },
  { key: "self-assessment", label: "Self Assessment", paths: ["/pegawai/self-assessment"] },
  {
    key: "approval-center",
    label: "Approval Center",
    paths: ["/pegawai/approval-center"],
    warning:
      "Pengajuan yang sedang menunggu persetujuan tidak bisa diproses selama nonaktif. Izin Lembur yang tidak diproses sampai batas waktunya bisa ditolak otomatis oleh sistem.",
  },
  { key: "ruang-tim", label: "Ruang Tim", paths: ["/pegawai/ruang-tim"] },
  {
    key: "pengumuman",
    label: "Pengumuman",
    paths: ["/pegawai/pengumuman"],
    warning:
      "Jendela wajib baca tidak muncul selama nonaktif. Pengumuman wajib baca yang belum dikonfirmasi akan muncul lagi setelah diaktifkan. Tab Notifikasi tetap bisa dibuka.",
  },
  { key: "kendaraan", label: "Pinjam Mobil", paths: ["/pegawai/kendaraan", "/pegawai/kelola-kendaraan"] },
  { key: "perpustakaan", label: "Perpustakaan", paths: ["/pegawai/perpustakaan"] },
  { key: "absensi", label: "Riwayat Absensi", paths: ["/pegawai/absensi"] },
  { key: "dokumen-saya", label: "Dokumen Saya", paths: ["/pegawai/dokumen-saya"] },
]

export const FEATURE_BY_KEY = new Map(FEATURES.map((f) => [f.key, f]))

export const FEATURE_STATUS_LABEL: Record<FeatureStatusValue, string> = {
  AKTIF: "Aktif",
  PENGEMBANGAN: "Dalam Pengembangan",
  PEMELIHARAAN: "Pemeliharaan",
}

// Label pendek di menu sidebar.
export const FEATURE_MENU_LABEL: Record<LockedStatus, string> = {
  PENGEMBANGAN: "Segera Hadir",
  PEMELIHARAAN: "Pemeliharaan",
}

export const FEATURE_DEFAULT_MESSAGE: Record<LockedStatus, string> = {
  PENGEMBANGAN: "Fitur ini sedang disiapkan dan belum dapat digunakan.",
  PEMELIHARAAN: "Fitur ini sedang diperbaiki sementara. Data Anda tetap aman.",
}

export const FEATURE_MESSAGE_MAX = 200
export const FEATURE_AVAILABLE_MAX = 100
export const FEATURE_MIN_SCHEDULE_MINUTES = 5

export function defaultAnnounceTitle(label: string) {
  return `Fitur ${label} sudah dapat digunakan`
}
export function defaultAnnounceBody(label: string) {
  return `Fitur ${label} kini sudah dapat digunakan melalui menu ${label}. Terima kasih atas kesabarannya.`
}

function matchesPath(prefix: string, pathname: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function featureForPath(pathname: string): FeatureDef | null {
  return FEATURES.find((f) => f.paths.some((p) => matchesPath(p, pathname))) ?? null
}

export function lockedPageHref(key: string) {
  return `/pegawai/fitur-nonaktif/${key}`
}

// Status kunci yang dikirim ke client (sidebar, kartu dashboard, pita SuperAdmin).
export type FeatureLockInfo = {
  key: string
  label: string
  status: LockedStatus
  message: string | null
  availableText: string | null
  activateAt: string | null // ISO
}
export type FeatureLockMap = Record<string, FeatureLockInfo>

export function lockForPath(locks: FeatureLockMap, pathname: string): FeatureLockInfo | null {
  const f = featureForPath(pathname)
  return f ? (locks[f.key] ?? null) : null
}

// Tandai menu sidebar milik fitur yang terkunci: tetap tampil, diarahkan ke
// halaman keterangan, badge disembunyikan.
export function applyFeatureLocks(entries: NavEntry[], locks: FeatureLockMap): NavEntry[] {
  if (Object.keys(locks).length === 0) return entries
  const lockLink = <T extends NavLink | NavSubItem>(item: T): T => {
    const lock = lockForPath(locks, item.href)
    if (!lock) return item
    return { ...item, href: lockedPageHref(lock.key), locked: FEATURE_MENU_LABEL[lock.status], ...("badge" in item ? { badge: undefined } : {}) }
  }
  return entries.map((entry) => {
    if (entry.type === "link") return lockLink(entry)
    if (entry.type === "group") return { ...entry, items: entry.items.map(lockLink) }
    return entry
  })
}
