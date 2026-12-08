import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { ANNOUNCEMENT_HR_DAILY_LIMIT } from "@/lib/announcement-access"
import { ANNOUNCEMENT_ARCHIVE_MONTHS, type AnnouncementAudienceValue } from "@/lib/announcement-labels"

// Penerima = akun (User) aktif. Dihitung saat terbit (snapshot).
export async function resolveAnnouncementRecipientIds(
  audience: AnnouncementAudienceValue,
  departmentIds: number[],
  employeeIds: number[],
  excludeUserId?: number | null
): Promise<number[]> {
  const where: Prisma.UserWhereInput = { isActive: true }
  if (audience === "BAGIAN") {
    if (departmentIds.length === 0) return []
    where.employee = { departmentId: { in: departmentIds }, isActive: true, isDeleted: false }
  } else if (audience === "ORANG") {
    if (employeeIds.length === 0) return []
    where.employee = { id: { in: employeeIds }, isActive: true, isDeleted: false }
  }
  const users = await prisma.user.findMany({ where, select: { id: true } })
  return users.map((u) => u.id).filter((id) => id !== excludeUserId)
}

// Batas awal arsip yang terlihat pegawai (3 bulan terakhir).
export function archiveWindowStart(now = new Date()) {
  const d = new Date(now)
  d.setMonth(d.getMonth() - ANNOUNCEMENT_ARCHIVE_MONTHS)
  return d
}

// Pengumuman terbit yang belum berakhir.
export function liveAnnouncementWhere(now = new Date()): Prisma.AnnouncementWhereInput {
  return { status: "TERBIT", OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }
}

// Pengumuman wajib baca yang belum dikonfirmasi pengguna ini.
export async function getPendingAcknowledgements(userId: number) {
  return prisma.announcementRecipient.findMany({
    where: { userId, acknowledgedAt: null, announcement: { ...liveAnnouncementWhere(), mustAcknowledge: true } },
    orderBy: { announcement: { publishedAt: "asc" } },
    include: { announcement: { include: { attachments: { orderBy: { id: "asc" } } } } },
  })
}

// Pengumuman "Penting" yang disematkan di dashboard (belum dibaca).
export async function getPinnedAnnouncements(userId: number) {
  return prisma.announcementRecipient.findMany({
    where: { userId, readAt: null, announcement: { ...liveAnnouncementWhere(), pinned: true } },
    orderBy: { announcement: { publishedAt: "desc" } },
    take: 3,
    include: { announcement: { select: { publicId: true, title: true, body: true, category: true, senderUnit: true, publishedAt: true } } },
  })
}

export async function countUnreadAnnouncements(userId: number) {
  return prisma.announcementRecipient.count({
    where: { userId, readAt: null, announcement: { status: "TERBIT", publishedAt: { gte: archiveWindowStart() } } },
  })
}

export function announcementExcerpt(body: string, max = 140) {
  const flat = body.replace(/\*\*/g, "").replace(/^[-*]\s+/gm, "").replace(/\s+/g, " ").trim()
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat
}

// Tautan tujuan notifikasi: akun tanpa identitas pegawai tidak bisa masuk /pegawai.
export function announcementReadHref(publicId: string, hasEmployee: boolean) {
  return hasEmployee ? `/pegawai/pengumuman/${publicId}` : `/admin/pengumuman/${publicId}`
}

// Pilihan bagian & pegawai untuk form pengumuman.
export async function loadAnnouncementAudienceOptions() {
  const [departments, employees] = await Promise.all([
    prisma.department.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.employee.findMany({
      where: { isActive: true, isDeleted: false, user: { isNot: null } },
      select: { id: true, fullName: true, employeeNumber: true, department: { select: { name: true } } },
      orderBy: { fullName: "asc" },
    }),
  ])
  return {
    departments,
    employees: employees.map((e) => ({
      id: e.id,
      name: e.fullName,
      employeeNumber: e.employeeNumber,
      departmentName: e.department.name,
    })),
  }
}

// Sisa batas kirim harian untuk pengguna ini; null = tanpa batas (SuperAdmin).
export async function getRemainingAnnouncementQuota(user: { id: string; role?: string | null }): Promise<number | null> {
  if (user.role === "SUPER_ADMIN") return null
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const used = await prisma.announcement.count({
    where: { createdByUserId: Number(user.id), submittedAt: { gte: start } },
  })
  return Math.max(0, ANNOUNCEMENT_HR_DAILY_LIMIT - used)
}
