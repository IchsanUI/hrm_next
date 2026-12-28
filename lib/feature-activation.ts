import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { publishAnnouncement } from "@/lib/announcement-publish"
import { invalidateFeatureLocks } from "@/lib/feature-flags"
import { FEATURE_BY_KEY, defaultAnnounceBody, defaultAnnounceTitle } from "@/lib/feature-registry"

// Aktivasi fitur (manual & terjadwal) + pengumuman otomatis. Terpisah dari
// lib/feature-flags.ts supaya proxy tidak ikut memuat modul pengumuman/push.

export type Actor = { userId: number | null; username: string }

// Mengaktifkan fitur (manual atau sesuai jadwal) lalu, bila diminta,
// menerbitkan pengumuman ke semua pengguna. Pengumuman gagal tidak
// membatalkan aktivasi — tertinggal sebagai draf dan dicatat di log.
export async function activateFeature(
  key: string,
  actor: Actor,
  opts: { announce: boolean; title?: string | null; body?: string | null; scheduled?: boolean }
) {
  const def = FEATURE_BY_KEY.get(key)
  if (!def) throw new Error("Fitur tidak dikenal.")

  // Hanya baris yang masih nonaktif yang diubah — mencegah aktivasi ganda
  // (manual vs penjadwal) menerbitkan pengumuman dua kali.
  const updated = await prisma.featureFlag.updateMany({
    where: { key, status: { not: "AKTIF" } },
    data: {
      status: "AKTIF",
      activateAt: null,
      announceOnActivate: false,
      announceTitle: null,
      announceBody: null,
      ...(actor.userId ? { updatedByUserId: actor.userId } : {}),
    },
  })
  if (updated.count === 0) return { activated: false, announced: false }
  invalidateFeatureLocks()

  await logActivity({
    userId: actor.userId,
    username: actor.username,
    action: "UPDATE",
    entityType: "FeatureFlag",
    description: opts.scheduled
      ? `Sistem mengaktifkan fitur ${def.label} sesuai jadwal.`
      : `${actor.username} mengaktifkan kembali fitur ${def.label}.`,
  })

  if (!opts.announce) return { activated: true, announced: false }

  const title = (opts.title?.trim() || defaultAnnounceTitle(def.label)).slice(0, 200)
  const body = opts.body?.trim() || defaultAnnounceBody(def.label)
  let announcementId: number | null = null
  try {
    const a = await prisma.announcement.create({
      data: {
        title,
        body,
        category: "PEMBARUAN_SISTEM",
        audience: "SEMUA",
        senderUnit: "Admin Sistem",
        linkUrl: def.paths[0],
        createdByUserId: actor.userId,
        createdByName: actor.username,
      },
    })
    announcementId = a.id
    await publishAnnouncement(a.id, null)
    await logActivity({
      userId: actor.userId,
      username: actor.username,
      action: "CREATE",
      entityType: "Announcement",
      description: `Pengumuman "${title}" diterbitkan otomatis saat fitur ${def.label} diaktifkan.`,
    })
    return { activated: true, announced: true }
  } catch (err) {
    console.error("Gagal menerbitkan pengumuman fitur aktif:", err)
    await logActivity({
      userId: actor.userId,
      username: actor.username,
      action: "UPDATE",
      entityType: "FeatureFlag",
      description: `Pengumuman fitur ${def.label} gagal diterbitkan${announcementId ? " dan tersimpan sebagai draf di Kelola Pengumuman" : ""}.`,
    })
    return { activated: true, announced: false }
  }
}

// Dipanggil penjadwal tiap menit: aktifkan fitur yang jadwalnya sudah lewat.
export async function activateDueFeatures(now = new Date()) {
  const due = await prisma.featureFlag.findMany({
    where: { status: { not: "AKTIF" }, activateAt: { lte: now } },
  })
  for (const f of due) {
    try {
      await activateFeature(
        f.key,
        { userId: f.updatedByUserId, username: "Sistem" },
        { announce: f.announceOnActivate, title: f.announceTitle, body: f.announceBody, scheduled: true }
      )
    } catch (err) {
      console.error(`Gagal mengaktifkan fitur ${f.key} sesuai jadwal:`, err)
    }
  }
}
