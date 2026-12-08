"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import {
  ANNOUNCEMENT_HR_DAILY_LIMIT,
  canManageAnnouncement,
  canManageAnnouncements,
  categoriesAllowedFor,
} from "@/lib/announcement-access"
import { getRemainingAnnouncementQuota, resolveAnnouncementRecipientIds } from "@/lib/announcement"
import { publishAnnouncement, sendAnnouncementReminder } from "@/lib/announcement-publish"
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_LABEL,
  ANNOUNCEMENT_LIMITS,
  ANNOUNCEMENT_MIN_SCHEDULE_MINUTES,
  type AnnouncementAudienceValue,
} from "@/lib/announcement-labels"
import {
  deleteAnnouncementFile,
  readAnnouncementUpload,
  writeAnnouncementFile,
  type AnnouncementUpload,
} from "@/lib/announcement-storage"

export type AnnouncementFormState =
  | { error?: string; success?: boolean; publicId?: string; recipientCount?: number }
  | undefined

async function requireManager() {
  const session = await auth()
  const user = session?.user
  if (!user || !canManageAnnouncements(user)) return null
  return user
}

// Batas kirim harian HR (SuperAdmin tidak dibatasi): dihitung dari pengumuman
// yang diterbitkan/dijadwalkan hari ini oleh pengguna ini.
async function remainingDailyQuota(user: { id: string; role?: string | null }) {
  return (await getRemainingAnnouncementQuota(user)) ?? Infinity
}

async function displayNameOf(user: { username: string; employeeId?: number | null }) {
  if (!user.employeeId) return user.username
  const employee = await prisma.employee.findUnique({ where: { id: user.employeeId }, select: { fullName: true } })
  return employee?.fullName ?? user.username
}

const textSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter.").max(ANNOUNCEMENT_LIMITS.titleMax, `Judul maksimal ${ANNOUNCEMENT_LIMITS.titleMax} karakter.`),
  body: z.string().trim().min(1, "Isi pengumuman wajib diisi.").max(ANNOUNCEMENT_LIMITS.bodyMax, `Isi maksimal ${ANNOUNCEMENT_LIMITS.bodyMax} karakter.`),
  category: z.enum(ANNOUNCEMENT_CATEGORIES, { message: "Pilih kategori." }),
  senderUnit: z.string().trim().min(2, "Nama pengirim wajib diisi.").max(ANNOUNCEMENT_LIMITS.senderUnitMax, "Nama pengirim terlalu panjang."),
  linkUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .refine((v) => !v || v.startsWith("/") || /^https:\/\//i.test(v), "Tautan harus diawali / (halaman HRIS) atau https://."),
  expiresAt: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Format tanggal berakhir tidak valid."),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES),
})

function ids(formData: FormData, key: string) {
  return [...new Set(formData.getAll(key).map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))]
}

// Dipanggil dari route API /api/pengumuman/simpan (multipart). Field "publicId" =
// ubah, tidak ada = buat. Field "intent": "draf" | "terbit".
export async function saveAnnouncementAction(formData: FormData): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }

  const publicId = String(formData.get("publicId") ?? "").trim()
  const intentRaw = formData.get("intent")
  const intent = intentRaw === "terbit" ? "terbit" : intentRaw === "jadwal" ? "jadwal" : "draf"

  const parsed = textSchema.safeParse({
    title: formData.get("title") ?? "",
    body: formData.get("body") ?? "",
    category: formData.get("category") ?? "",
    senderUnit: formData.get("senderUnit") ?? "",
    linkUrl: formData.get("linkUrl") ?? undefined,
    expiresAt: formData.get("expiresAt") ?? undefined,
    audience: formData.get("audience") ?? "SEMUA",
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Periksa kembali data yang diisi." }
  const d = parsed.data
  if (!categoriesAllowedFor(user).includes(d.category)) {
    return { error: `Kategori ${ANNOUNCEMENT_CATEGORY_LABEL[d.category]} hanya dapat dipakai SuperAdmin.` }
  }

  let scheduledAt: Date | null = null
  if (intent === "jadwal") {
    const raw = String(formData.get("scheduledAt") ?? "").trim()
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return { error: "Pilih tanggal dan jam tayang." }
    scheduledAt = new Date(raw)
    if (Number.isNaN(scheduledAt.getTime()) || scheduledAt.getTime() < Date.now() + ANNOUNCEMENT_MIN_SCHEDULE_MINUTES * 60_000) {
      return { error: `Waktu tayang harus minimal ${ANNOUNCEMENT_MIN_SCHEDULE_MINUTES} menit dari sekarang.` }
    }
  }

  let expiresAt: Date | null = null
  if (d.expiresAt) {
    expiresAt = new Date(`${d.expiresAt}T23:59:59`)
    if (expiresAt.getTime() <= Date.now()) return { error: "Tanggal berakhir harus di masa depan." }
    if (scheduledAt && expiresAt.getTime() <= scheduledAt.getTime()) return { error: "Tanggal berakhir harus sesudah waktu tayang." }
  }
  const pinned = formData.get("pinned") === "on"
  const mustAcknowledge = formData.get("mustAcknowledge") === "on"
  const departmentIds = d.audience === "BAGIAN" ? ids(formData, "departmentId") : []
  const employeeIds = d.audience === "ORANG" ? ids(formData, "employeeId") : []
  if (d.audience === "BAGIAN" && departmentIds.length === 0) return { error: "Pilih minimal satu bagian." }
  if (d.audience === "ORANG" && employeeIds.length === 0) return { error: "Pilih minimal satu pegawai." }

  const existing = publicId
    ? await prisma.announcement.findUnique({ where: { publicId }, include: { attachments: true } })
    : null
  if (publicId && !existing) return { error: "Pengumuman tidak ditemukan." }
  if (existing && !canManageAnnouncement(user, existing)) return { error: "Anda hanya dapat mengubah pengumuman buatan Anda sendiri." }
  if (existing?.status === "DITARIK") return { error: "Pengumuman yang sudah ditarik tidak dapat diubah." }
  const isPublished = existing?.status === "TERBIT"

  // Batas kirim harian (hanya HR) — dihitung saat menerbitkan/menjadwalkan.
  const willSubmit = !isPublished && (intent === "terbit" || intent === "jadwal")
  if (willSubmit && !existing?.submittedAt && (await remainingDailyQuota(user)) <= 0) {
    return { error: `Batas ${ANNOUNCEMENT_HR_DAILY_LIMIT} pengumuman per hari sudah tercapai. Coba lagi besok, atau simpan sebagai draf.` }
  }

  // ── Lampiran (hanya saat masih draf / pengumuman baru) ──
  const removeIds = isPublished ? [] : ids(formData, "removeAttachmentId")
  const keptAttachments = (existing?.attachments ?? []).filter((a) => !removeIds.includes(a.id))
  const newFiles = isPublished
    ? []
    : formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0)
  const uploads: AnnouncementUpload[] = []
  let newBytes = 0
  for (const file of newFiles) {
    const result = await readAnnouncementUpload(file)
    if ("error" in result) return { error: result.error }
    newBytes += result.buffer.length
    uploads.push(result)
  }
  if (newBytes > ANNOUNCEMENT_LIMITS.totalMaxBytes) {
    return { error: "Total ukuran berkas baru terlalu besar (maksimal 11 MB sekali simpan). Kurangi atau kompres berkasnya." }
  }
  const countKind = (kind: "PDF" | "GAMBAR") =>
    keptAttachments.filter((a) => a.kind === kind).length + uploads.filter((u) => u.kind === kind).length
  if (countKind("PDF") > ANNOUNCEMENT_LIMITS.maxPdf) return { error: `Maksimal ${ANNOUNCEMENT_LIMITS.maxPdf} PDF per pengumuman.` }
  if (countKind("GAMBAR") > ANNOUNCEMENT_LIMITS.maxImages) return { error: `Maksimal ${ANNOUNCEMENT_LIMITS.maxImages} gambar per pengumuman.` }

  const storedNames: { upload: AnnouncementUpload; storedName: string }[] = []
  for (const upload of uploads) storedNames.push({ upload, storedName: await writeAnnouncementFile(upload) })

  const createdByName = existing?.createdByName ?? (await displayNameOf(user))

  try {
    let announcementId: number
    if (existing) {
      announcementId = existing.id
      await prisma.announcement.update({
        where: { id: existing.id },
        data: {
          title: d.title,
          body: d.body,
          category: d.category,
          senderUnit: d.senderUnit,
          linkUrl: d.linkUrl || null,
          expiresAt,
          pinned,
          ...(isPublished
            ? { editedAt: new Date() }
            : {
                mustAcknowledge,
                audience: d.audience,
                status: intent === "jadwal" ? "TERJADWAL" : "DRAF",
                scheduledAt: intent === "jadwal" ? scheduledAt : null,
                ...(intent === "jadwal" && !existing.submittedAt ? { submittedAt: new Date() } : {}),
              }),
        },
      })
      if (!isPublished) {
        await prisma.announcementTarget.deleteMany({ where: { announcementId } })
        if (removeIds.length) await prisma.announcementAttachment.deleteMany({ where: { announcementId, id: { in: removeIds } } })
      }
    } else {
      const created = await prisma.announcement.create({
        data: {
          title: d.title,
          body: d.body,
          category: d.category,
          senderUnit: d.senderUnit,
          linkUrl: d.linkUrl || null,
          expiresAt,
          pinned,
          mustAcknowledge,
          audience: d.audience,
          createdByUserId: Number(user.id),
          createdByName,
          ...(intent === "jadwal" ? { status: "TERJADWAL" as const, scheduledAt, submittedAt: new Date() } : {}),
        },
      })
      announcementId = created.id
    }

    if (!isPublished) {
      await prisma.announcementTarget.createMany({
        data: [
          ...departmentIds.map((departmentId) => ({ announcementId, departmentId })),
          ...employeeIds.map((employeeId) => ({ announcementId, employeeId })),
        ],
      })
      for (const { upload, storedName } of storedNames) {
        await prisma.announcementAttachment.create({
          data: {
            announcementId,
            kind: upload.kind,
            originalName: upload.originalName,
            storedName,
            mimeType: upload.mimeType,
            sizeBytes: upload.buffer.length,
          },
        })
      }
      for (const a of existing?.attachments.filter((x) => removeIds.includes(x.id)) ?? []) {
        await deleteAnnouncementFile(a.storedName)
      }
    }

    const saved = await prisma.announcement.findUniqueOrThrow({ where: { id: announcementId } })
    let recipientCount: number | undefined
    if (intent === "terbit" && (saved.status === "DRAF" || saved.status === "TERJADWAL")) {
      try {
        const result = await publishAnnouncement(saved.id, Number(user.id))
        recipientCount = result.recipientCount
      } catch (err) {
        console.error("Gagal menerbitkan pengumuman:", err)
        revalidatePath("/admin/pengumuman")
        return {
          error: "Draf tersimpan, tetapi pengumuman belum terbit karena tidak ada penerima yang cocok dengan sasaran.",
          publicId: saved.publicId,
        }
      }
    }

    await logActivity({
      userId: Number(user.id),
      username: user.username,
      action: existing ? "UPDATE" : "CREATE",
      entityType: "Announcement",
      description: `${existing ? "Mengubah" : "Membuat"} pengumuman "${d.title}" (${ANNOUNCEMENT_CATEGORY_LABEL[d.category]})${intent === "terbit" ? " dan menerbitkannya" : intent === "jadwal" && scheduledAt ? ` dan menjadwalkan tayang ${scheduledAt.toLocaleString("id-ID")}` : ""}.`,
    })
    revalidatePath("/admin/pengumuman")
    revalidatePath("/pegawai/pengumuman")
    return { success: true, publicId: saved.publicId, recipientCount }
  } catch (err) {
    console.error("Gagal menyimpan pengumuman:", err)
    for (const { storedName } of storedNames) await deleteAnnouncementFile(storedName)
    return { error: "Gagal menyimpan pengumuman. Coba lagi." }
  }
}

// Pratinjau jumlah penerima sebelum terbit.
export async function previewAnnouncementAudienceAction(
  audience: AnnouncementAudienceValue,
  departmentIds: number[],
  employeeIds: number[]
): Promise<{ count: number } | { error: string }> {
  const user = await requireManager()
  if (!user) return { error: "Tidak berwenang." }
  if (!ANNOUNCEMENT_AUDIENCES.includes(audience)) return { error: "Sasaran tidak valid." }
  const recipients = await resolveAnnouncementRecipientIds(
    audience,
    departmentIds.filter(Number.isInteger),
    employeeIds.filter(Number.isInteger),
    Number(user.id)
  )
  return { count: recipients.length }
}

export async function withdrawAnnouncementAction(publicId: string, reason: string): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }
  const text = reason.trim()
  if (text.length < 3) return { error: "Tulis alasan penarikan (minimal 3 karakter)." }
  if (text.length > 500) return { error: "Alasan maksimal 500 karakter." }
  const a = await prisma.announcement.findUnique({ where: { publicId } })
  if (!a || a.status !== "TERBIT") return { error: "Hanya pengumuman yang sedang terbit yang dapat ditarik." }
  if (!canManageAnnouncement(user, a)) return { error: "Anda hanya dapat menarik pengumuman buatan Anda sendiri." }
  await prisma.announcement.update({
    where: { id: a.id },
    data: { status: "DITARIK", withdrawnAt: new Date(), withdrawnReason: text },
  })
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "UPDATE",
    entityType: "Announcement",
    description: `Menarik pengumuman "${a.title}". Alasan: ${text}`,
  })
  revalidatePath("/admin/pengumuman")
  revalidatePath("/pegawai/pengumuman")
  return { success: true }
}

export async function deleteAnnouncementDraftAction(publicId: string): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }
  const a = await prisma.announcement.findUnique({ where: { publicId }, include: { attachments: true } })
  if (!a) return { error: "Pengumuman tidak ditemukan." }
  if (!canManageAnnouncement(user, a)) return { error: "Anda hanya dapat menghapus pengumuman buatan Anda sendiri." }
  if (a.status !== "DRAF" && a.status !== "TERJADWAL") return { error: "Hanya draf atau pengumuman terjadwal yang dapat dihapus. Pengumuman terbit harus ditarik." }
  await prisma.announcement.delete({ where: { id: a.id } })
  for (const att of a.attachments) await deleteAnnouncementFile(att.storedName)
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "DELETE",
    entityType: "Announcement",
    description: `Menghapus ${a.status === "TERJADWAL" ? "pengumuman terjadwal" : "draf pengumuman"} "${a.title}".`,
  })
  revalidatePath("/admin/pengumuman")
  return { success: true }
}

// Batalkan jadwal tayang: kembali menjadi draf.
export async function cancelScheduleAction(publicId: string): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }
  const a = await prisma.announcement.findUnique({ where: { publicId } })
  if (!a || a.status !== "TERJADWAL") return { error: "Pengumuman ini tidak sedang terjadwal (mungkin sudah terbit)." }
  if (!canManageAnnouncement(user, a)) return { error: "Anda hanya dapat mengubah pengumuman buatan Anda sendiri." }
  await prisma.announcement.update({ where: { id: a.id }, data: { status: "DRAF", scheduledAt: null } })
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "UPDATE",
    entityType: "Announcement",
    description: `Membatalkan jadwal tayang pengumuman "${a.title}" (kembali menjadi draf).`,
  })
  revalidatePath("/admin/pengumuman")
  return { success: true }
}

// Salin pengumuman menjadi draf baru (isi, kategori, sasaran, opsi tampilan;
// lampiran TIDAK ikut disalin dan waktu tayang dikosongkan).
export async function duplicateAnnouncementAction(publicId: string): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }
  const a = await prisma.announcement.findUnique({ where: { publicId }, include: { targets: true } })
  if (!a) return { error: "Pengumuman tidak ditemukan." }
  if (!canManageAnnouncement(user, a)) return { error: "Anda hanya dapat menyalin pengumuman buatan Anda sendiri." }
  const category = categoriesAllowedFor(user).includes(a.category) ? a.category : "UMUM"
  const copy = await prisma.announcement.create({
    data: {
      title: `${a.title} (salinan)`.slice(0, ANNOUNCEMENT_LIMITS.titleMax),
      body: a.body,
      category,
      pinned: a.pinned,
      mustAcknowledge: a.mustAcknowledge,
      linkUrl: a.linkUrl,
      audience: a.audience,
      senderUnit: a.senderUnit,
      createdByUserId: Number(user.id),
      createdByName: await displayNameOf(user),
      targets: {
        create: a.targets.map((t) => ({ departmentId: t.departmentId, employeeId: t.employeeId })),
      },
    },
  })
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "CREATE",
    entityType: "Announcement",
    description: `Menyalin pengumuman "${a.title}" menjadi draf baru.`,
  })
  revalidatePath("/admin/pengumuman")
  return { success: true, publicId: copy.publicId }
}

// Kirim ulang notifikasi hanya ke penerima yang belum membaca (sekali per 24 jam).
export async function remindUnreadAnnouncementAction(publicId: string): Promise<AnnouncementFormState> {
  const user = await requireManager()
  if (!user) return { error: "Anda tidak berwenang mengelola pengumuman." }
  const a = await prisma.announcement.findUnique({ where: { publicId } })
  if (!a) return { error: "Pengumuman tidak ditemukan." }
  if (!canManageAnnouncement(user, a)) return { error: "Anda hanya dapat mengingatkan pengumuman buatan Anda sendiri." }
  const result = await sendAnnouncementReminder(a.id)
  if ("error" in result) {
    const when = result.nextAt
      ? ` Bisa lagi ${result.nextAt.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}.`
      : ""
    return { error: `${result.error}${when}` }
  }
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "UPDATE",
    entityType: "Announcement",
    description: `Mengirim pengingat pengumuman "${a.title}" ke ${result.count} penerima yang belum membaca.`,
  })
  revalidatePath(`/admin/pengumuman/${publicId}`)
  return { success: true, recipientCount: result.count }
}

// Penerima menekan "Saya sudah membaca" pada pengumuman wajib baca.
export async function acknowledgeAnnouncementAction(publicId: string): Promise<{ ok: boolean }> {
  const session = await auth()
  if (!session?.user) return { ok: false }
  const now = new Date()
  const result = await prisma.announcementRecipient.updateMany({
    where: { userId: Number(session.user.id), acknowledgedAt: null, announcement: { publicId } },
    data: { acknowledgedAt: now },
  })
  // Konfirmasi juga dihitung sebagai "sudah dibaca".
  await prisma.announcementRecipient.updateMany({
    where: { userId: Number(session.user.id), readAt: null, announcement: { publicId } },
    data: { readAt: now },
  })
  revalidatePath("/pegawai/pengumuman")
  revalidatePath("/pegawai/dashboard")
  return { ok: result.count > 0 }
}
