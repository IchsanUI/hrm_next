"use server"

import { revalidatePath } from "next/cache"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { invalidateFeatureLocks } from "@/lib/feature-flags"
import { activateFeature } from "@/lib/feature-activation"
import {
  FEATURE_AVAILABLE_MAX,
  FEATURE_BY_KEY,
  FEATURE_MESSAGE_MAX,
  FEATURE_MIN_SCHEDULE_MINUTES,
  FEATURE_STATUS_LABEL,
  type LockedStatus,
} from "@/lib/feature-registry"

type Result = { ok: true; message: string } | { ok: false; error: string }

const ANNOUNCE_BODY_MAX = 2000

async function requireSuperAdmin() {
  const session = await auth()
  if (session?.user.role !== "SUPER_ADMIN") return null
  return { userId: Number(session.user.id), username: session.user.username ?? "SuperAdmin" }
}

function formatSchedule(d: Date) {
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

export type SaveFeatureLockInput = {
  key: string
  status: LockedStatus
  message: string
  availableText: string
  activateAt: string | null // ISO; null = aktif kembali manual
  announce: boolean
  announceTitle: string
  announceBody: string
}

// Menonaktifkan fitur, atau mengubah pengaturan fitur yang sudah nonaktif.
export async function saveFeatureLockAction(input: SaveFeatureLockInput): Promise<Result> {
  const actor = await requireSuperAdmin()
  if (!actor) return { ok: false, error: "Hanya SuperAdmin yang dapat mengatur fitur." }

  const def = FEATURE_BY_KEY.get(input.key)
  if (!def) return { ok: false, error: "Fitur tidak dikenal." }
  if (input.status !== "PENGEMBANGAN" && input.status !== "PEMELIHARAAN") return { ok: false, error: "Status tidak valid." }

  const message = input.message.trim()
  const availableText = input.availableText.trim()
  const announceTitle = input.announceTitle.trim()
  const announceBody = input.announceBody.trim()
  if (message.length > FEATURE_MESSAGE_MAX) return { ok: false, error: `Keterangan maksimal ${FEATURE_MESSAGE_MAX} karakter.` }
  if (availableText.length > FEATURE_AVAILABLE_MAX) return { ok: false, error: `Perkiraan tersedia maksimal ${FEATURE_AVAILABLE_MAX} karakter.` }
  if (announceTitle.length > 200) return { ok: false, error: "Judul pengumuman maksimal 200 karakter." }
  if (announceBody.length > ANNOUNCE_BODY_MAX) return { ok: false, error: `Isi pengumuman maksimal ${ANNOUNCE_BODY_MAX} karakter.` }

  let activateAt: Date | null = null
  if (input.activateAt) {
    activateAt = new Date(input.activateAt)
    if (Number.isNaN(activateAt.getTime())) return { ok: false, error: "Jadwal aktif tidak valid." }
    if (activateAt.getTime() < Date.now() + FEATURE_MIN_SCHEDULE_MINUTES * 60_000) {
      return { ok: false, error: `Jadwal aktif minimal ${FEATURE_MIN_SCHEDULE_MINUTES} menit dari sekarang.` }
    }
  }

  const existing = await prisma.featureFlag.findUnique({ where: { key: def.key } })
  const wasLocked = !!existing && existing.status !== "AKTIF"
  const data = {
    status: input.status,
    message: message || null,
    availableText: availableText || null,
    activateAt,
    announceOnActivate: input.announce,
    announceTitle: input.announce ? announceTitle || null : null,
    announceBody: input.announce ? announceBody || null : null,
    updatedByUserId: actor.userId,
  }
  await prisma.featureFlag.upsert({ where: { key: def.key }, create: { key: def.key, ...data }, update: data })
  invalidateFeatureLocks()

  const detail = [FEATURE_STATUS_LABEL[input.status], activateAt ? `aktif otomatis ${formatSchedule(activateAt)}` : "aktif kembali manual"]
  if (input.announce) detail.push("diumumkan saat aktif")
  await logActivity({
    userId: actor.userId,
    username: actor.username,
    action: "UPDATE",
    entityType: "FeatureFlag",
    description: wasLocked
      ? `${actor.username} mengubah pengaturan fitur nonaktif ${def.label} (${detail.join(", ")}).`
      : `${actor.username} menonaktifkan fitur ${def.label} (${detail.join(", ")}).`,
  })
  revalidatePath("/", "layout")
  return { ok: true, message: wasLocked ? `Pengaturan ${def.label} disimpan.` : `${def.label} dinonaktifkan.` }
}

export async function enableFeatureAction(input: {
  key: string
  announce: boolean
  announceTitle: string
  announceBody: string
}): Promise<Result> {
  const actor = await requireSuperAdmin()
  if (!actor) return { ok: false, error: "Hanya SuperAdmin yang dapat mengatur fitur." }
  const def = FEATURE_BY_KEY.get(input.key)
  if (!def) return { ok: false, error: "Fitur tidak dikenal." }
  if (input.announceTitle.trim().length > 200) return { ok: false, error: "Judul pengumuman maksimal 200 karakter." }
  if (input.announceBody.trim().length > ANNOUNCE_BODY_MAX) return { ok: false, error: `Isi pengumuman maksimal ${ANNOUNCE_BODY_MAX} karakter.` }

  const res = await activateFeature(def.key, actor, {
    announce: input.announce,
    title: input.announceTitle,
    body: input.announceBody,
  })
  revalidatePath("/", "layout")
  if (!res.activated) return { ok: false, error: `${def.label} sudah aktif.` }
  if (input.announce && !res.announced) {
    return { ok: true, message: `${def.label} aktif kembali, tetapi pengumuman gagal diterbitkan. Periksa Kelola Pengumuman.` }
  }
  return { ok: true, message: `${def.label} aktif kembali${res.announced ? " dan sudah diumumkan" : ""}.` }
}
