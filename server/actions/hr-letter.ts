"use server"

import { revalidatePath } from "next/cache"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { createNotification, createNotificationForUsers } from "@/lib/notifications"
import { revokeDocumentSeals } from "@/lib/document-seal"
import {
  canManageHrLetterSettings,
  canManageSkk,
  getConfiguredSigner,
  getHrLetterSettings,
  getSkkManagerUserIds,
  issueHrLetter,
  userIdForEmployee,
} from "@/lib/hr-letter"
import {
  HR_LETTER_REASON_MAX,
  NUMBER_FORMAT_PLACEHOLDERS,
  SKK_MAX_ACTIVE_REQUESTS,
  SKK_NOTE_MAX,
  SKK_PURPOSE_OTHER_MAX,
  SKK_PURPOSES,
  type HrLetterApprovalModeValue,
  type HrLetterLanguageValue,
} from "@/lib/hr-letter-labels"

// Server action Administrasi SDM — Surat Keterangan Kerja
// (docs/prd-hr-administration.md, Tahap 1).

type Result = { ok: true; message: string } | { ok: false; error: string }

const ADMIN_PATH = "/admin/hr-administration"
const EMPLOYEE_PATH = "/pegawai/dokumen-saya"

async function currentUser() {
  const session = await auth()
  if (!session?.user) return null
  return session.user
}

function revalidateAll() {
  revalidatePath(ADMIN_PATH)
  revalidatePath(EMPLOYEE_PATH)
}

export type SkkRequestInput = {
  language: HrLetterLanguageValue
  purposeKey: string
  purposeOther: string
  note: string
}

function validateRequest(input: SkkRequestInput): { error: string } | { purposeText: string; note: string | null } {
  if (input.language !== "ID" && input.language !== "EN") return { error: "Bahasa surat tidak valid." }
  const purpose = SKK_PURPOSES.find((p) => p.key === input.purposeKey)
  if (!purpose) return { error: "Pilih keperluan surat." }
  const other = input.purposeOther.trim()
  if (purpose.key === "LAINNYA") {
    if (other.length < 3) return { error: "Tuliskan keperluan surat." }
    if (other.length > SKK_PURPOSE_OTHER_MAX) return { error: `Keperluan maksimal ${SKK_PURPOSE_OTHER_MAX} karakter.` }
  }
  const note = input.note.trim()
  if (note.length > SKK_NOTE_MAX) return { error: `Catatan maksimal ${SKK_NOTE_MAX} karakter.` }
  return { purposeText: purpose.key === "LAINNYA" ? other : purpose.id, note: note || null }
}

// Pegawai mengajukan SKK untuk dirinya sendiri.
export async function requestSkkAction(input: SkkRequestInput): Promise<Result> {
  const user = await currentUser()
  if (!user?.employeeId) return { ok: false, error: "Akun Anda tidak terhubung dengan data pegawai." }
  const v = validateRequest(input)
  if ("error" in v) return { ok: false, error: v.error }

  const employee = await prisma.employee.findUnique({
    where: { id: user.employeeId },
    select: { id: true, fullName: true, isActive: true, isDeleted: true },
  })
  if (!employee || !employee.isActive || employee.isDeleted) return { ok: false, error: "Data pegawai Anda tidak aktif." }

  const active = await prisma.hrLetter.count({
    where: { employeeId: employee.id, status: { in: ["MENUNGGU", "MENUNGGU_TTD"] } },
  })
  if (active >= SKK_MAX_ACTIVE_REQUESTS) {
    return { ok: false, error: `Masih ada ${active} pengajuan yang belum selesai. Tunggu hingga diproses.` }
  }

  const letter = await prisma.hrLetter.create({
    data: {
      type: "SKK",
      employeeId: employee.id,
      language: input.language,
      purposeKey: input.purposeKey,
      purposeText: v.purposeText,
      note: v.note,
      requestedByUserId: Number(user.id),
    },
  })

  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "CREATE",
    entityType: "HrLetter",
    description: `${user.username} mengajukan Surat Keterangan Kerja (${v.purposeText}).`,
  })
  await createNotificationForUsers(await getSkkManagerUserIds(), {
    title: "Pengajuan Surat Keterangan Kerja",
    message: `${employee.fullName} mengajukan SKK untuk keperluan ${v.purposeText}.`,
    link: `${ADMIN_PATH}?surat=${letter.publicId}`,
  })
  revalidateAll()
  return { ok: true, message: "Pengajuan terkirim. Anda akan mendapat notifikasi saat surat terbit." }
}

// Pegawai membatalkan pengajuannya yang belum diproses.
export async function cancelSkkRequestAction(publicId: string): Promise<Result> {
  const user = await currentUser()
  if (!user?.employeeId) return { ok: false, error: "Akun Anda tidak terhubung dengan data pegawai." }
  const updated = await prisma.hrLetter.updateMany({
    where: { publicId, employeeId: user.employeeId, status: "MENUNGGU" },
    data: { status: "DIBATALKAN", cancelledAt: new Date(), cancelReason: "Dibatalkan oleh pemohon." },
  })
  if (updated.count === 0) return { ok: false, error: "Pengajuan tidak dapat dibatalkan (mungkin sudah diproses)." }
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "UPDATE",
    entityType: "HrLetter",
    description: `${user.username} membatalkan pengajuan Surat Keterangan Kerja.`,
  })
  revalidateAll()
  return { ok: true, message: "Pengajuan dibatalkan." }
}

async function notifyEmployee(employeeId: number, title: string, message: string) {
  const userId = await userIdForEmployee(employeeId)
  if (userId) await createNotification({ userId, title, message, link: EMPLOYEE_PATH })
}

// Lanjutkan surat berstatus MENUNGGU sesuai alur di pengaturan: langsung
// terbit (HR_ONLY) atau diteruskan ke penandatangan (HR_THEN_SIGNER).
async function advanceLetter(letterId: number, actor: { id: number; username: string }): Promise<Result> {
  const settings = await getHrLetterSettings()
  const signer = await getConfiguredSigner(settings)
  if (!signer) return { ok: false, error: "Penandatangan SKK belum diatur. Atur dulu di Pengaturan Administrasi SDM." }

  const letter = await prisma.hrLetter.findUnique({
    where: { id: letterId },
    include: { employee: { select: { fullName: true } } },
  })
  if (!letter) return { ok: false, error: "Surat tidak ditemukan." }

  if (settings.approvalMode === "HR_THEN_SIGNER") {
    const updated = await prisma.hrLetter.updateMany({
      where: { id: letterId, status: "MENUNGGU" },
      data: {
        status: "MENUNGGU_TTD",
        signerEmployeeId: signer.employeeId,
        signerName: signer.name,
        signerTitle: signer.title,
        signerTitleEn: signer.titleEn,
        processedByUserId: actor.id,
        processedAt: new Date(),
      },
    })
    if (updated.count === 0) return { ok: false, error: "Status surat sudah berubah. Muat ulang halaman." }
    const signerUserId = await userIdForEmployee(signer.employeeId)
    if (signerUserId) {
      await createNotification({
        userId: signerUserId,
        title: "Surat Keterangan Kerja menunggu tanda tangan",
        message: `SKK untuk ${letter.employee.fullName} (${letter.purposeText}) menunggu persetujuan Anda.`,
        link: EMPLOYEE_PATH,
      })
    }
    await logActivity({
      userId: actor.id,
      username: actor.username,
      action: "APPROVE",
      entityType: "HrLetter",
      description: `${actor.username} memverifikasi SKK ${letter.employee.fullName} dan meneruskannya ke ${signer.name}.`,
    })
    return { ok: true, message: `Diteruskan ke ${signer.name} untuk ditandatangani.` }
  }

  try {
    const issued = await issueHrLetter(letterId, { fromStatus: ["MENUNGGU"], processedByUserId: actor.id, signer, markSigned: true })
    await logActivity({
      userId: actor.id,
      username: actor.username,
      action: "APPROVE",
      entityType: "HrLetter",
      description: `${actor.username} menerbitkan SKK ${issued.letterNumber} untuk ${letter.employee.fullName}.`,
    })
    await notifyEmployee(letter.employeeId, "Surat Keterangan Kerja terbit", `SKK ${issued.letterNumber} sudah terbit dan dapat diunduh.`)
    return { ok: true, message: `Surat terbit dengan nomor ${issued.letterNumber}.` }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Gagal menerbitkan surat." }
  }
}

// HR memproses pengajuan pegawai.
export async function processSkkAction(publicId: string): Promise<Result> {
  const user = await currentUser()
  if (!canManageSkk(user)) return { ok: false, error: "Anda tidak punya akses ke Administrasi SDM." }
  const letter = await prisma.hrLetter.findUnique({ where: { publicId }, select: { id: true, status: true } })
  if (!letter || letter.status !== "MENUNGGU") return { ok: false, error: "Pengajuan tidak dalam status menunggu." }
  const result = await advanceLetter(letter.id, { id: Number(user!.id), username: user!.username })
  revalidateAll()
  return result
}

// HR membuat SKK langsung untuk pegawai (tanpa pengajuan).
export async function createSkkForEmployeeAction(input: SkkRequestInput & { employeePublicId: string }): Promise<Result> {
  const user = await currentUser()
  if (!canManageSkk(user)) return { ok: false, error: "Anda tidak punya akses ke Administrasi SDM." }
  const v = validateRequest(input)
  if ("error" in v) return { ok: false, error: v.error }
  const employee = await prisma.employee.findUnique({
    where: { publicId: input.employeePublicId },
    select: { id: true, fullName: true, isActive: true, isDeleted: true },
  })
  if (!employee || !employee.isActive || employee.isDeleted) return { ok: false, error: "Pegawai tidak ditemukan atau tidak aktif." }
  if (!(await getConfiguredSigner())) {
    return { ok: false, error: "Penandatangan SKK belum diatur. Atur dulu di Pengaturan Administrasi SDM." }
  }

  const letter = await prisma.hrLetter.create({
    data: {
      type: "SKK",
      employeeId: employee.id,
      language: input.language,
      purposeKey: input.purposeKey,
      purposeText: v.purposeText,
      note: v.note,
      requestedByUserId: Number(user!.id),
      createdByHr: true,
    },
  })
  await logActivity({
    userId: Number(user!.id),
    username: user!.username,
    action: "CREATE",
    entityType: "HrLetter",
    description: `${user!.username} membuat SKK untuk ${employee.fullName} (${v.purposeText}).`,
  })
  const result = await advanceLetter(letter.id, { id: Number(user!.id), username: user!.username })
  revalidateAll()
  return result
}

// HR menolak pengajuan.
export async function rejectSkkAction(publicId: string, reason: string): Promise<Result> {
  const user = await currentUser()
  if (!canManageSkk(user)) return { ok: false, error: "Anda tidak punya akses ke Administrasi SDM." }
  const text = reason.trim()
  if (text.length < 3) return { ok: false, error: "Tuliskan alasan penolakan." }
  if (text.length > HR_LETTER_REASON_MAX) return { ok: false, error: `Alasan maksimal ${HR_LETTER_REASON_MAX} karakter.` }
  const letter = await prisma.hrLetter.findUnique({
    where: { publicId },
    include: { employee: { select: { fullName: true } } },
  })
  if (!letter) return { ok: false, error: "Surat tidak ditemukan." }
  const updated = await prisma.hrLetter.updateMany({
    where: { id: letter.id, status: { in: ["MENUNGGU", "MENUNGGU_TTD"] } },
    data: { status: "DITOLAK", rejectReason: text, processedByUserId: Number(user!.id), processedAt: new Date() },
  })
  if (updated.count === 0) return { ok: false, error: "Status surat sudah berubah. Muat ulang halaman." }
  await logActivity({
    userId: Number(user!.id),
    username: user!.username,
    action: "REJECT",
    entityType: "HrLetter",
    description: `${user!.username} menolak pengajuan SKK ${letter.employee.fullName}: ${text}`,
  })
  await notifyEmployee(letter.employeeId, "Pengajuan SKK ditolak", `Pengajuan SKK Anda ditolak: ${text}`)
  revalidateAll()
  return { ok: true, message: "Pengajuan ditolak." }
}

// HR mencabut surat yang sudah terbit. Nomor tidak dipakai ulang dan
// halaman verifikasi QR menampilkan status Dibatalkan.
export async function revokeSkkAction(publicId: string, reason: string): Promise<Result> {
  const user = await currentUser()
  if (!canManageSkk(user)) return { ok: false, error: "Anda tidak punya akses ke Administrasi SDM." }
  const text = reason.trim()
  if (text.length < 3) return { ok: false, error: "Tuliskan alasan pembatalan." }
  if (text.length > HR_LETTER_REASON_MAX) return { ok: false, error: `Alasan maksimal ${HR_LETTER_REASON_MAX} karakter.` }
  const letter = await prisma.hrLetter.findUnique({ where: { publicId }, include: { employee: { select: { fullName: true } } } })
  if (!letter) return { ok: false, error: "Surat tidak ditemukan." }
  const updated = await prisma.hrLetter.updateMany({
    where: { id: letter.id, status: "TERBIT" },
    data: { status: "DIBATALKAN", cancelReason: text, cancelledAt: new Date() },
  })
  if (updated.count === 0) return { ok: false, error: "Hanya surat yang sudah terbit yang dapat dibatalkan." }
  await revokeDocumentSeals("HR_LETTER_SKK", publicId, text)
  await logActivity({
    userId: Number(user!.id),
    username: user!.username,
    action: "DELETE",
    entityType: "HrLetter",
    description: `${user!.username} membatalkan SKK ${letter.letterNumber} (${letter.employee.fullName}): ${text}`,
  })
  await notifyEmployee(letter.employeeId, "Surat Keterangan Kerja dibatalkan", `SKK ${letter.letterNumber} dibatalkan: ${text}`)
  revalidateAll()
  return { ok: true, message: "Surat dibatalkan." }
}

// Penandatangan menyetujui (alur HR_THEN_SIGNER) → surat terbit.
export async function signSkkAction(publicId: string): Promise<Result> {
  const user = await currentUser()
  if (!user?.employeeId) return { ok: false, error: "Akun Anda tidak terhubung dengan data pegawai." }
  const letter = await prisma.hrLetter.findUnique({ where: { publicId }, include: { employee: { select: { fullName: true } } } })
  if (!letter || letter.status !== "MENUNGGU_TTD" || letter.signerEmployeeId !== user.employeeId) {
    return { ok: false, error: "Surat ini tidak menunggu tanda tangan Anda." }
  }
  try {
    const issued = await issueHrLetter(letter.id, { fromStatus: ["MENUNGGU_TTD"], markSigned: true })
    await logActivity({
      userId: Number(user.id),
      username: user.username,
      action: "APPROVE",
      entityType: "HrLetter",
      description: `${user.username} menandatangani SKK ${issued.letterNumber} untuk ${letter.employee.fullName}.`,
    })
    await notifyEmployee(letter.employeeId, "Surat Keterangan Kerja terbit", `SKK ${issued.letterNumber} sudah terbit dan dapat diunduh.`)
    revalidateAll()
    return { ok: true, message: `Surat terbit dengan nomor ${issued.letterNumber}.` }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Gagal menerbitkan surat." }
  }
}

// Penandatangan menolak.
export async function rejectSkkBySignerAction(publicId: string, reason: string): Promise<Result> {
  const user = await currentUser()
  if (!user?.employeeId) return { ok: false, error: "Akun Anda tidak terhubung dengan data pegawai." }
  const text = reason.trim()
  if (text.length < 3) return { ok: false, error: "Tuliskan alasan penolakan." }
  if (text.length > HR_LETTER_REASON_MAX) return { ok: false, error: `Alasan maksimal ${HR_LETTER_REASON_MAX} karakter.` }
  const letter = await prisma.hrLetter.findUnique({ where: { publicId }, include: { employee: { select: { fullName: true } } } })
  if (!letter) return { ok: false, error: "Surat tidak ditemukan." }
  const updated = await prisma.hrLetter.updateMany({
    where: { id: letter.id, status: "MENUNGGU_TTD", signerEmployeeId: user.employeeId },
    data: { status: "DITOLAK", rejectReason: text },
  })
  if (updated.count === 0) return { ok: false, error: "Surat ini tidak menunggu tanda tangan Anda." }
  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "REJECT",
    entityType: "HrLetter",
    description: `${user.username} menolak menandatangani SKK ${letter.employee.fullName}: ${text}`,
  })
  await notifyEmployee(letter.employeeId, "Pengajuan SKK ditolak", `Pengajuan SKK Anda ditolak: ${text}`)
  if (letter.processedByUserId) {
    await createNotification({
      userId: letter.processedByUserId,
      title: "SKK ditolak penandatangan",
      message: `SKK ${letter.employee.fullName} ditolak: ${text}`,
      link: ADMIN_PATH,
    })
  }
  revalidateAll()
  return { ok: true, message: "Surat ditolak." }
}

export type HrLetterSettingsInput = {
  signerEmployeePublicId: string
  signerTitle: string
  signerTitleEn: string
  numberFormat: string
  validityMonths: number
  approvalMode: HrLetterApprovalModeValue
}

export async function saveHrLetterSettingsAction(input: HrLetterSettingsInput): Promise<Result> {
  const user = await currentUser()
  if (!canManageHrLetterSettings(user)) return { ok: false, error: "Anda tidak punya akses ke Pengaturan Administrasi SDM." }

  const signerTitle = input.signerTitle.trim()
  const signerTitleEn = input.signerTitleEn.trim()
  const numberFormat = input.numberFormat.trim()
  if (signerTitle.length < 3 || signerTitle.length > 150) return { ok: false, error: "Jabatan penandatangan wajib diisi (maks. 150 karakter)." }
  if (signerTitleEn.length < 3 || signerTitleEn.length > 150) return { ok: false, error: "Jabatan (bahasa Inggris) wajib diisi (maks. 150 karakter)." }
  if (!numberFormat.includes("{nomor}")) return { ok: false, error: "Format nomor wajib memuat {nomor}." }
  if (!numberFormat.includes("{tahun}")) return { ok: false, error: "Format nomor wajib memuat {tahun} agar nomor tidak bentrok antar tahun." }
  if (numberFormat.length > 100) return { ok: false, error: "Format nomor maksimal 100 karakter." }
  const unknown = numberFormat.match(/\{[^}]*\}/g)?.filter((t) => !(NUMBER_FORMAT_PLACEHOLDERS as readonly string[]).includes(t))
  if (unknown?.length) return { ok: false, error: `Kode tidak dikenal di format nomor: ${unknown.join(", ")}` }
  const validityMonths = Math.round(Number(input.validityMonths))
  if (!Number.isFinite(validityMonths) || validityMonths < 1 || validityMonths > 12) {
    return { ok: false, error: "Masa berlaku antara 1–12 bulan." }
  }
  if (input.approvalMode !== "HR_ONLY" && input.approvalMode !== "HR_THEN_SIGNER") return { ok: false, error: "Alur persetujuan tidak valid." }

  let signerEmployeeId: number | null = null
  if (input.signerEmployeePublicId) {
    const e = await prisma.employee.findUnique({
      where: { publicId: input.signerEmployeePublicId },
      select: { id: true, isActive: true, isDeleted: true },
    })
    if (!e || !e.isActive || e.isDeleted) return { ok: false, error: "Penandatangan tidak ditemukan atau tidak aktif." }
    signerEmployeeId = e.id
  }

  const data = {
    skkSignerEmployeeId: signerEmployeeId,
    skkSignerTitle: signerTitle,
    skkSignerTitleEn: signerTitleEn,
    skkNumberFormat: numberFormat,
    skkValidityMonths: validityMonths,
    skkApprovalMode: input.approvalMode,
    updatedByUserId: Number(user!.id),
  }
  await prisma.hrLetterSettings.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data })
  await logActivity({
    userId: Number(user!.id),
    username: user!.username,
    action: "UPDATE",
    entityType: "HrLetterSettings",
    description: `${user!.username} mengubah pengaturan Surat Keterangan Kerja.`,
  })
  revalidatePath(ADMIN_PATH, "layout")
  return { ok: true, message: "Pengaturan disimpan." }
}

