"use server"

import { revalidatePath } from "next/cache"
import ExcelJS from "exceljs"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { nationalHolidaySchema } from "@/lib/validations/master-data"
import { HOLIDAY_ANNOUNCEMENT_MAX_DAYS_BEFORE } from "@/lib/holiday-announcement"

export type MasterDataState = { error?: string; success?: boolean } | undefined

async function logHoliday(action: string, name: string) {
  const session = await auth()
  await logActivity({
    userId: session?.user.id ? Number(session.user.id) : null,
    username: session?.user.username ?? "system",
    action,
    entityType: "NationalHoliday",
    description: `${session?.user.username ?? "system"} ${
      action === "CREATE" ? "menambahkan" : action === "UPDATE" ? "memperbarui" : "menghapus"
    } hari libur "${name}".`,
  })
}

export async function createNationalHolidayAction(
  _prevState: MasterDataState,
  formData: FormData
): Promise<MasterDataState> {
  const parsed = nationalHolidaySchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Tanggal dan nama hari libur wajib diisi." }
  }
  await prisma.nationalHoliday.create({
    data: {
      date: new Date(parsed.data.date),
      name: parsed.data.name,
      isOfficeOpen: parsed.data.isOfficeOpen,
      announcementMessage: parsed.data.announcementMessage,
    },
  })
  await logHoliday("CREATE", parsed.data.name)
  revalidatePath("/admin/hari-libur")
  return { success: true }
}

export async function updateNationalHolidayAction(
  id: number,
  _prevState: MasterDataState,
  formData: FormData
): Promise<MasterDataState> {
  const parsed = nationalHolidaySchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Tanggal dan nama hari libur wajib diisi." }
  }
  const newDate = new Date(parsed.data.date)
  const before = await prisma.nationalHoliday.findUnique({ where: { id }, select: { date: true } })
  // Tanggal dipindah → pengumuman boleh dikirim lagi untuk tanggal barunya.
  const dateChanged = before ? before.date.getTime() !== newDate.getTime() : false
  await prisma.nationalHoliday.update({
    where: { id },
    data: {
      date: newDate,
      name: parsed.data.name,
      isOfficeOpen: parsed.data.isOfficeOpen,
      announcementMessage: parsed.data.announcementMessage,
      ...(dateChanged ? { announcementSentAt: null, announcementPublicId: null } : {}),
    },
  })
  await logHoliday("UPDATE", parsed.data.name)
  revalidatePath("/admin/hari-libur")
  return { success: true }
}

export async function deleteNationalHolidayAction(id: number) {
  const holiday = await prisma.nationalHoliday.findUnique({ where: { id } })
  await prisma.nationalHoliday.delete({ where: { id } })
  if (holiday) {
    await logHoliday("DELETE", holiday.name)
  }
  revalidatePath("/admin/hari-libur")
}

export type ImportHolidayState =
  | { error: string; success?: undefined }
  | { success: true; imported: number; skipped: number; messagesUpdated: number; errors: string[]; error?: undefined }
  | undefined

// Menerima tanggal dalam bentuk Date (Excel serial date otomatis dibaca
// ExcelJS sebagai Date) atau string "DD-MM-YYYY" / "YYYY-MM-DD".
function parseTemplateDate(raw: unknown): Date | null {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return new Date(Date.UTC(raw.getFullYear(), raw.getMonth(), raw.getDate()))
  }
  if (typeof raw === "string") {
    const value = raw.trim()
    const ddmmyyyy = value.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/)
    if (ddmmyyyy) {
      const [, d, m, y] = ddmmyyyy
      return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)))
    }
    const yyyymmdd = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
    if (yyyymmdd) {
      const [, y, m, d] = yyyymmdd
      return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)))
    }
  }
  return null
}

// Isi sel Excel sebagai teks (termasuk rich text / hasil rumus).
function cellText(raw: unknown): string {
  if (raw === null || raw === undefined) return ""
  if (typeof raw === "string") return raw.trim()
  if (typeof raw === "object") {
    const v = raw as { richText?: { text: string }[]; result?: unknown; text?: unknown }
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("").trim()
    if (v.result !== undefined) return String(v.result).trim()
    if (typeof v.text === "string") return v.text.trim()
  }
  return String(raw).trim()
}

function parseTemplateOfficeOpen(raw: unknown): boolean {
  const value = String(raw ?? "").trim().toLowerCase()
  return value === "ya" || value === "yes" || value === "true"
}

export async function importNationalHolidaysAction(
  _prevState: ImportHolidayState,
  formData: FormData
): Promise<ImportHolidayState> {
  const file = formData.get("file")
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Pilih file Excel terlebih dahulu." }
  }

  const workbook = new ExcelJS.Workbook()
  try {
    await workbook.xlsx.load(await file.arrayBuffer())
  } catch {
    return { error: "File tidak bisa dibaca. Pastikan formatnya .xlsx sesuai template." }
  }

  const sheet = workbook.worksheets[0]
  if (!sheet) {
    return { error: "File Excel tidak memiliki sheet data." }
  }

  const errors: string[] = []
  const rows: { date: Date; name: string; isOfficeOpen: boolean; message: string | null }[] = []

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return // header
    const dateCell = row.getCell(1).value
    const nameCell = row.getCell(2).value
    const officeOpenCell = row.getCell(3).value
    const messageCell = row.getCell(4).value

    const isBlankRow = !dateCell && !nameCell
    if (isBlankRow) return

    const date = parseTemplateDate(dateCell)
    const name = typeof nameCell === "string" ? nameCell.trim() : String(nameCell ?? "").trim()

    if (!date) {
      errors.push(`Baris ${rowNumber}: tanggal tidak valid.`)
      return
    }
    if (!name) {
      errors.push(`Baris ${rowNumber}: nama hari libur wajib diisi.`)
      return
    }
    const message = cellText(messageCell)
    if (message.length > 2000) {
      errors.push(`Baris ${rowNumber}: pesan pengumuman maksimal 2000 karakter.`)
      return
    }
    rows.push({ date, name, isOfficeOpen: parseTemplateOfficeOpen(officeOpenCell), message: message || null })
  })

  if (rows.length === 0 && errors.length === 0) {
    return { error: "Tidak ada data hari libur pada file." }
  }

  let imported = 0
  let skipped = 0
  let messagesUpdated = 0
  for (const row of rows) {
    const existing = await prisma.nationalHoliday.findFirst({ where: { date: row.date } })
    if (existing) {
      // Tanggal sudah ada: data lain tidak ditimpa, tapi Pesan Pengumuman
      // diisi/diperbarui bila kolomnya diisi & pengumumannya belum terkirim —
      // supaya hari libur yang sudah terdaftar bisa dilengkapi pesannya
      // cukup dengan impor ulang template.
      if (row.message && !existing.announcementSentAt && row.message !== existing.announcementMessage) {
        await prisma.nationalHoliday.update({ where: { id: existing.id }, data: { announcementMessage: row.message } })
        messagesUpdated += 1
      } else {
        skipped += 1
      }
      continue
    }
    await prisma.nationalHoliday.create({
      data: { date: row.date, name: row.name, isOfficeOpen: row.isOfficeOpen, announcementMessage: row.message },
    })
    imported += 1
  }

  if (imported > 0 || messagesUpdated > 0) {
    const session = await auth()
    await logActivity({
      userId: session?.user.id ? Number(session.user.id) : null,
      username: session?.user.username ?? "system",
      action: "CREATE",
      entityType: "NationalHoliday",
      description: `${session?.user.username ?? "system"} mengimpor ${imported} hari libur dari Excel${messagesUpdated ? ` (${messagesUpdated} pesan pengumuman diperbarui)` : ""}.`,
    })
    revalidatePath("/admin/hari-libur")
  }

  return { success: true, imported, skipped, messagesUpdated, errors }
}

export type HolidayAnnouncementSettingsState = { error?: string; success?: boolean } | undefined

export async function saveHolidayAnnouncementSettingsAction(input: {
  enabled: boolean
  daysBefore: number
  sendHour: number
  pinned: boolean
}): Promise<HolidayAnnouncementSettingsState> {
  const session = await auth()
  const role = session?.user.role
  if (!session?.user || (role !== "SUPER_ADMIN" && role !== "HR_ADMIN")) {
    return { error: "Anda tidak berwenang mengubah pengaturan ini." }
  }
  const { enabled, pinned } = input
  const daysBefore = Number(input.daysBefore)
  const sendHour = Number(input.sendHour)
  if (!Number.isInteger(daysBefore) || daysBefore < 0 || daysBefore > HOLIDAY_ANNOUNCEMENT_MAX_DAYS_BEFORE) {
    return { error: `Waktu kirim harus 0–${HOLIDAY_ANNOUNCEMENT_MAX_DAYS_BEFORE} hari sebelum tanggal libur.` }
  }
  if (!Number.isInteger(sendHour) || sendHour < 0 || sendHour > 23) {
    return { error: "Jam kirim harus antara 00 dan 23." }
  }

  await prisma.holidayAnnouncementSettings.upsert({
    where: { id: 1 },
    create: { id: 1, enabled, daysBefore, sendHour, pinned },
    update: { enabled, daysBefore, sendHour, pinned },
  })
  await logActivity({
    userId: Number(session.user.id),
    username: session.user.username,
    action: "UPDATE",
    entityType: "HolidayAnnouncementSettings",
    description: `${session.user.username} ${enabled ? "mengaktifkan" : "menonaktifkan"} Pengumuman Hari Libur (H-${daysBefore} pukul ${String(sendHour).padStart(2, "0")}.00${pinned ? ", disematkan" : ""}).`,
  })
  revalidatePath("/admin/hari-libur")
  return { success: true }
}
