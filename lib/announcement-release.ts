import { prisma } from "@/lib/prisma"
import { APP_VERSION } from "@/lib/app-version"
import { createNotificationForUsers } from "@/lib/notifications"
import { RELEASE_NOTES } from "@/lib/release-notes"

// Membuat DRAF pengumuman dari catatan rilis versi yang sedang berjalan —
// sekali per versi (Announcement.releaseVersion unik). Tidak pernah terbit
// sendiri: SuperAdmin diberi tahu dan menerbitkannya setelah memeriksa.
export async function ensureReleaseNoteDraft(): Promise<boolean> {
  const note = RELEASE_NOTES[APP_VERSION]
  if (!note) return false
  const existing = await prisma.announcement.findUnique({ where: { releaseVersion: APP_VERSION }, select: { id: true } })
  if (existing) return false

  let created
  try {
    created = await prisma.announcement.create({
      data: {
        title: `Pembaruan HRIS v${APP_VERSION}: ${note.title}`.slice(0, 200),
        body: ["Versi baru HRIS sudah tersedia. Yang berubah:", "", ...note.points.map((p) => `- ${p}`)].join("\n"),
        category: "PEMBARUAN_SISTEM",
        audience: "SEMUA",
        senderUnit: "Admin Sistem",
        createdByName: "Sistem (otomatis)",
        releaseVersion: APP_VERSION,
      },
    })
  } catch {
    return false // balapan antar-proses: draf sudah dibuat pihak lain
  }
  const superAdmins = await prisma.user.findMany({ where: { isActive: true, role: { name: "SUPER_ADMIN" } }, select: { id: true } })
  await createNotificationForUsers(
    superAdmins.map((u) => u.id),
    {
      title: "Draf pengumuman versi baru siap ditinjau",
      message: `Draf pengumuman untuk HRIS v${APP_VERSION} dibuat otomatis. Periksa lalu terbitkan.`,
      link: `/admin/pengumuman/${created.publicId}/ubah`,
    }
  )
  return true
}
