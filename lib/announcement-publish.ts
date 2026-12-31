import { prisma } from "@/lib/prisma"
import { createNotification, createNotificationForUsers } from "@/lib/notifications"
import {
  announcementExcerpt,
  announcementReadHref,
  resolveAnnouncementRecipientIds,
} from "@/lib/announcement"
import { ANNOUNCEMENT_REMINDER_COOLDOWN_HOURS, type AnnouncementAudienceValue } from "@/lib/announcement-labels"

// Kirim notifikasi (+ push) ke daftar akun. Penerima dengan & tanpa identitas
// pegawai punya halaman baca yang berbeda (akun tanpa pegawai tidak bisa masuk /pegawai).
async function notifyRecipients(
  publicId: string,
  userIds: number[],
  title: string,
  message: string
) {
  if (userIds.length === 0) return
  const withEmployee = await prisma.user.findMany({
    where: { id: { in: userIds }, employeeId: { not: null } },
    select: { id: true },
  })
  const employeeUserIds = new Set(withEmployee.map((u) => u.id))
  await createNotificationForUsers(
    userIds.filter((id) => employeeUserIds.has(id)),
    { title, message, link: announcementReadHref(publicId, true) }
  )
  await createNotificationForUsers(
    userIds.filter((id) => !employeeUserIds.has(id)),
    { title, message, link: announcementReadHref(publicId, false) }
  )
}

// Menetapkan penerima (snapshot), menandai terbit, lalu mengirim notifikasi + push.
// Melempar Error bila tidak ada penerima (status tidak diubah).
export async function publishAnnouncement(
  announcementId: number,
  excludeUserId: number | null
): Promise<{ recipientCount: number }> {
  const a = await prisma.announcement.findUniqueOrThrow({ where: { id: announcementId }, include: { targets: true } })
  const recipientIds = await resolveAnnouncementRecipientIds(
    a.audience as AnnouncementAudienceValue,
    a.targets.map((t) => t.departmentId).filter((x): x is number => x !== null),
    a.targets.map((t) => t.employeeId).filter((x): x is number => x !== null),
    excludeUserId
  )
  if (recipientIds.length === 0) throw new Error("Tidak ada penerima.")

  const now = new Date()
  // Klaim atomik: status diubah ke TERBIT HANYA bila masih DRAF/TERJADWAL.
  // Kalau dua permintaan terbit datang bersamaan (tombol diklik berkali-kali,
  // atau penjadwal bertepatan dengan terbit manual), cuma satu yang menang —
  // yang lain tidak mengirim notifikasi kedua.
  const claimed = await prisma.$transaction(async (tx) => {
    const { count } = await tx.announcement.updateMany({
      where: { id: announcementId, status: { in: ["DRAF", "TERJADWAL"] } },
      data: { status: "TERBIT", publishedAt: now, submittedAt: a.submittedAt ?? now, scheduledAt: null },
    })
    if (count === 0) return false
    await tx.announcementRecipient.createMany({
      data: recipientIds.map((userId) => ({ announcementId, userId })),
      skipDuplicates: true,
    })
    return true
  })
  if (!claimed) {
    return { recipientCount: await prisma.announcementRecipient.count({ where: { announcementId } }) }
  }
  await notifyRecipients(a.publicId, recipientIds, `Pengumuman: ${a.title}`, announcementExcerpt(a.body))
  return { recipientCount: recipientIds.length }
}

// Terbitkan pengumuman TERJADWAL yang waktunya sudah tiba. Dipanggil penjadwal tiap menit.
export async function runScheduledAnnouncements(): Promise<{ published: number; failed: number }> {
  const due = await prisma.announcement.findMany({
    where: { status: "TERJADWAL", scheduledAt: { lte: new Date() } },
    select: { id: true, publicId: true, title: true, createdByUserId: true },
    orderBy: { scheduledAt: "asc" },
    take: 20,
  })
  let published = 0
  let failed = 0
  for (const a of due) {
    try {
      await publishAnnouncement(a.id, a.createdByUserId)
      published++
    } catch (err) {
      failed++
      console.error(`Gagal menerbitkan pengumuman terjadwal ${a.publicId}:`, err)
      // Kembalikan ke draf agar tidak dicoba terus; beri tahu pembuatnya.
      await prisma.announcement.update({ where: { id: a.id }, data: { status: "DRAF", scheduledAt: null } })
      if (a.createdByUserId) {
        await createNotification({
          userId: a.createdByUserId,
          title: "Pengumuman terjadwal gagal terbit",
          message: `"${a.title}" dikembalikan ke draf karena tidak ada penerima yang cocok dengan sasaran.`,
          link: `/admin/pengumuman/${a.publicId}/ubah`,
        })
      }
    }
  }
  return { published, failed }
}

export type ReminderResult = { count: number } | { error: string; nextAt?: Date }

// Pengingat ke penerima yang belum membaca (atau belum konfirmasi bila wajib baca).
export function pendingReminderWhere(announcement: { id: number; mustAcknowledge: boolean }) {
  return {
    announcementId: announcement.id,
    ...(announcement.mustAcknowledge ? { acknowledgedAt: null } : { readAt: null }),
    user: { isActive: true },
  }
}

export async function sendAnnouncementReminder(announcementId: number): Promise<ReminderResult> {
  const a = await prisma.announcement.findUniqueOrThrow({ where: { id: announcementId } })
  if (a.status !== "TERBIT") return { error: "Pengingat hanya untuk pengumuman yang sedang terbit." }
  if (a.expiresAt && a.expiresAt.getTime() <= Date.now()) return { error: "Pengumuman ini sudah berakhir." }
  if (a.lastReminderAt) {
    const nextAt = new Date(a.lastReminderAt.getTime() + ANNOUNCEMENT_REMINDER_COOLDOWN_HOURS * 3600 * 1000)
    if (nextAt.getTime() > Date.now()) return { error: "Pengingat sudah dikirim dalam 24 jam terakhir.", nextAt }
  }
  const pending = await prisma.announcementRecipient.findMany({
    where: pendingReminderWhere(a),
    select: { userId: true },
  })
  if (pending.length === 0) return { error: "Semua penerima sudah membaca." }
  await prisma.announcement.update({ where: { id: a.id }, data: { lastReminderAt: new Date() } })
  await notifyRecipients(
    a.publicId,
    pending.map((p) => p.userId),
    `Pengumuman (pengingat): ${a.title}`,
    `Pengingat — ${announcementExcerpt(a.body, 120)}`
  )
  return { count: pending.length }
}
