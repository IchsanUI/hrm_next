import { auth } from "@/auth"
import { getPendingAcknowledgements } from "@/lib/announcement"
import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { AnnouncementGateDialog } from "@/components/announcement-gate-dialog"
import { isFeatureLockedFor } from "@/lib/feature-flags"

// Jendela pengumuman wajib baca — dipasang di layout pegawai & admin. Tidak
// merender apa pun bila tidak ada pengumuman wajib baca yang belum dikonfirmasi.
export async function AnnouncementGate() {
  const session = await auth()
  if (!session?.user) return null
  // Fitur Pengumuman sedang dinonaktifkan: jendela wajib baca tidak muncul
  // (muncul lagi setelah diaktifkan, karena konfirmasinya belum ada).
  if (await isFeatureLockedFor("pengumuman", session.user)) return null
  let pending
  try {
    pending = await getPendingAcknowledgements(Number(session.user.id))
  } catch (err) {
    console.error("Gagal memuat pengumuman wajib baca:", err)
    return null
  }
  if (pending.length === 0) return null
  return (
    <AnnouncementGateDialog
      items={pending.map(({ announcement: a }) => ({
        publicId: a.publicId,
        title: a.title,
        body: a.body,
        category: a.category as AnnouncementCategoryValue,
        senderUnit: a.senderUnit,
        createdByName: a.createdByName,
        publishedAt: (a.publishedAt ?? a.createdAt).toISOString(),
        linkUrl: a.linkUrl,
        attachments: a.attachments.map((x) => ({ id: x.id, kind: x.kind, originalName: x.originalName, sizeBytes: x.sizeBytes })),
      }))}
    />
  )
}
