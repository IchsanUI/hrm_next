// Hak mengelola Pengumuman (docs/prd-pengumuman.md bagian 6).
//  - SUPER_ADMIN: semua kategori, semua pengumuman, tanpa batas kirim.
//  - HR_ADMIN: hanya bila diberi menu "umum.pengumuman" (Manajemen Akses HR).
//    Kategori Pembaruan Sistem & Pemeliharaan tidak boleh, hanya mengubah/menarik/
//    melihat statistik pengumuman MILIKNYA sendiri, dan dibatasi
//    ANNOUNCEMENT_HR_DAILY_LIMIT pengumuman per hari. Kirim ke semua pengguna
//    dan wajib baca boleh (keputusan 8 Desember 2026).
import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"

type SessionUser = { id?: string | null; role?: string | null; menuAccess?: string[] | null }

export const ANNOUNCEMENT_MENU_KEY = "umum.pengumuman"
export const ANNOUNCEMENT_HR_DAILY_LIMIT = 5

export function isAnnouncementSuperAdmin(user: SessionUser | null | undefined) {
  return user?.role === "SUPER_ADMIN"
}

export function canManageAnnouncements(user: SessionUser | null | undefined) {
  return (
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "HR_ADMIN" && !!user.menuAccess?.includes(ANNOUNCEMENT_MENU_KEY))
  )
}

// SuperAdmin boleh atas semua pengumuman; HR hanya yang dibuatnya sendiri.
export function canManageAnnouncement(
  user: SessionUser | null | undefined,
  announcement: { createdByUserId: number | null }
) {
  if (!canManageAnnouncements(user)) return false
  if (isAnnouncementSuperAdmin(user)) return true
  return announcement.createdByUserId !== null && announcement.createdByUserId === Number(user?.id)
}

export function categoriesAllowedFor(user: SessionUser | null | undefined): AnnouncementCategoryValue[] {
  const all: AnnouncementCategoryValue[] = ["PEMBARUAN_SISTEM", "PEMELIHARAAN", "KEPEGAWAIAN", "UMUM", "MENDESAK"]
  if (isAnnouncementSuperAdmin(user)) return all
  return all.filter((c) => c !== "PEMBARUAN_SISTEM" && c !== "PEMELIHARAAN")
}

export function defaultSenderUnit(user: SessionUser | null | undefined) {
  return isAnnouncementSuperAdmin(user) ? "Admin Sistem" : "Personalia"
}
