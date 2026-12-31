import ExcelJS from "exceljs"

import { prisma } from "@/lib/prisma"
import { buildAttendanceMatrix } from "@/lib/attendance/dashboard"
import { dateKey } from "@/lib/attendance/day-summary"
import { signWorkbook } from "@/lib/app-signature"
import type { MonthRange } from "@/lib/reports/attendance-kpi-report"

// Laporan Kehadiran Harian — SATU BARIS PER PEGAWAI PER TANGGAL (termasuk
// hari tanpa tap), beda dari Export Data Mentah (satu baris per tap, hari
// tanpa tap tidak muncul). Status dihitung dengan aturan yang SAMA dengan
// Dashboard Absensi (lib/attendance/dashboard.ts) supaya angkanya cocok:
// hari kerja = WorkShift.workDays tanpa libur nasional/cuti bersama yang
// kantornya tutup; Izin = tertutup izin yang SUDAH disetujui. Pengajuan yang
// masih diproses & Izin Tidak Absen tidak mengubah status — hanya dicatat di
// Keterangan supaya HR bisa menelusuri.

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } }
const BORDER_COLOR = { argb: "FFCBD5E1" }
const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: BORDER_COLOR },
  bottom: { style: "thin", color: BORDER_COLOR },
  left: { style: "thin", color: BORDER_COLOR },
  right: { style: "thin", color: BORDER_COLOR },
}
const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } })

export type DailyStatus =
  | "Hadir"
  | "Tidak tap pulang"
  | "Belum tap pulang"
  | "Tidak Hadir"
  | "Belum absen"
  | "Izin"
  | "Libur"
  | "Bukan hari kerja"

// Warna baris membantu memindai; teks status tetap tertulis (bukan warna saja).
const STATUS_FILL: Partial<Record<DailyStatus, ExcelJS.Fill>> = {
  "Tidak Hadir": fill("FFFEE2E2"),
  "Tidak tap pulang": fill("FFFEF3C7"),
  Izin: fill("FFE0F2FE"),
  Libur: fill("FFF1F5F9"),
  "Bukan hari kerja": fill("FFF8FAFC"),
}

const WEEKDAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"]

function excelDate(d: Date) {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}
function excelTime(d: Date) {
  return new Date(Date.UTC(1899, 11, 30, d.getHours(), d.getMinutes(), d.getSeconds()))
}
function utcKey(d: Date) {
  return `${d.getUTCFullYear()}-${d.getUTCMonth()}-${d.getUTCDate()}`
}
function numericOrText(value: string) {
  return /^\d+$/.test(value) ? Number(value) : value
}

const PENDING_LABEL = {
  cuti: "Cuti",
  cutiBesar: "Cuti Besar",
  unpaid: "Cuti di Luar Tanggungan",
  maternity: "Cuti Bersalin",
  special: "Cuti Khusus",
  sick: "Sakit",
  dispensation: "Dispensasi",
} as const

export async function buildAttendanceDailyReportWorkbook(
  range: Pick<MonthRange, "start" | "end" | "label">,
  options: { employeeId?: number; exportedBy?: string; employeeName?: string } = {}
): Promise<ExcelJS.Workbook | null> {
  const matrix = await buildAttendanceMatrix(range.start, range.end)
  const employees = options.employeeId
    ? matrix.employees.filter((e) => e.id === options.employeeId)
    : matrix.employees
  if (employees.length === 0 || matrix.days.length === 0) return null

  const ids = employees.map((e) => e.id)
  const utcStart = new Date(Date.UTC(range.start.getFullYear(), range.start.getMonth(), range.start.getDate()))
  const utcEnd = new Date(Date.UTC(range.end.getFullYear(), range.end.getMonth(), range.end.getDate()))
  const pendingWhere = {
    employeeId: { in: ids },
    status: { in: ["PENDING_APPROVAL" as const, "REVISI" as const] },
    startDate: { lte: utcEnd },
    endDate: { gte: utcStart },
  }
  const pendingSimpleWhere = { ...pendingWhere, status: "PENDING_APPROVAL" as const }
  const sel = { employeeId: true, startDate: true, endDate: true } as const
  const [meta, holidays, cuti, cutiBesar, unpaid, maternity, special, sick, dispensation, offSite, statements] =
    await Promise.all([
      prisma.employee.findMany({ where: { id: { in: ids } }, select: { id: true, pinAttendance: true } }),
      prisma.nationalHoliday.findMany({
        where: { date: { gte: utcStart, lte: utcEnd }, isOfficeOpen: false },
        select: { date: true, name: true },
      }),
      prisma.cutiRequest.findMany({ where: pendingWhere, select: sel }),
      prisma.cutiBesarRequest.findMany({ where: pendingSimpleWhere, select: sel }),
      prisma.unpaidLeaveRequest.findMany({ where: pendingSimpleWhere, select: sel }),
      prisma.maternityLeaveRequest.findMany({ where: pendingSimpleWhere, select: sel }),
      prisma.specialLeaveRequest.findMany({ where: pendingSimpleWhere, select: sel }),
      prisma.sickLeaveRequest.findMany({ where: pendingWhere, select: sel }),
      prisma.dispensationRequest.findMany({ where: pendingSimpleWhere, select: sel }),
      prisma.offSiteAttendanceRequest.findMany({
        where: { employeeId: { in: ids }, status: "PENDING_APPROVAL", date: { gte: utcStart, lte: utcEnd } },
        select: { employeeId: true, date: true },
      }),
      prisma.attendanceStatementRequest.findMany({
        where: { employeeId: { in: ids }, status: { not: "REJECTED" }, date: { gte: utcStart, lte: utcEnd } },
        select: { employeeId: true, date: true, status: true },
      }),
    ])
  const pinById = new Map(meta.map((m) => [m.id, m.pinAttendance ?? ""]))
  const holidayName = new Map(holidays.map((h) => [utcKey(h.date), h.name]))

  // Catatan tambahan per pegawai per tanggal (format kunci dateKey lokal).
  const notes = new Map<string, string[]>()
  const addNote = (employeeId: number, key: string, note: string) => {
    const k = `${employeeId}|${key}`
    const list = notes.get(k)
    if (list) {
      if (!list.includes(note)) list.push(note)
    } else notes.set(k, [note])
  }
  const ranges: [readonly { employeeId: number; startDate: Date; endDate: Date }[], string][] = [
    [cuti, PENDING_LABEL.cuti],
    [cutiBesar, PENDING_LABEL.cutiBesar],
    [unpaid, PENDING_LABEL.unpaid],
    [maternity, PENDING_LABEL.maternity],
    [special, PENDING_LABEL.special],
    [sick, PENDING_LABEL.sick],
    [dispensation, PENDING_LABEL.dispensation],
  ]
  for (const [rows, label] of ranges) {
    for (const r of rows) {
      const cursor = new Date(Math.max(r.startDate.getTime(), utcStart.getTime()))
      while (cursor.getTime() <= Math.min(r.endDate.getTime(), utcEnd.getTime())) {
        addNote(r.employeeId, utcKey(cursor), `Ada pengajuan ${label} (belum disetujui)`)
        cursor.setUTCDate(cursor.getUTCDate() + 1)
      }
    }
  }
  for (const r of offSite) addNote(r.employeeId, utcKey(r.date), "Ada pengajuan Absen Luar Kantor (belum disetujui)")
  for (const r of statements) {
    addNote(
      r.employeeId,
      utcKey(r.date),
      `Izin Tidak Absen (${r.status === "APPROVED" ? "disetujui" : "belum disetujui"})`
    )
  }

  type Row = {
    employee: (typeof employees)[number]
    day: Date
    status: DailyStatus
    checkIn: Date | null
    checkInLocation: string | null
    checkOut: Date | null
    checkOutLocation: string | null
    note: string
  }
  const todayKey = matrix.todayKey
  const rows: Row[] = []
  const sortedEmployees = [...employees].sort((a, b) => a.name.localeCompare(b.name))
  for (const e of sortedEmployees) {
    const records = matrix.records.get(e.id)
    for (const day of matrix.days) {
      const key = dateKey(day)
      const rec = records?.get(key)
      const extra = notes.get(`${e.id}|${key}`) ?? []
      if (!rec) {
        const holiday = holidayName.get(key)
        rows.push({
          employee: e,
          day,
          status: holiday ? "Libur" : "Bukan hari kerja",
          checkIn: null,
          checkInLocation: null,
          checkOut: null,
          checkOutLocation: null,
          note: [holiday, ...extra].filter(Boolean).join("; "),
        })
        continue
      }
      let status: DailyStatus
      const parts: string[] = []
      if (rec.kind === "HADIR") {
        status = rec.checkOut ? "Hadir" : key === todayKey ? "Belum tap pulang" : "Tidak tap pulang"
        if (rec.late) parts.push(`Terlambat ${rec.lateMinutes} menit`)
        if (rec.early) parts.push(`Pulang cepat ${rec.earlyMinutes} menit`)
      } else if (rec.kind === "IZIN") {
        status = "Izin"
        if (rec.leaveLabel) parts.push(rec.leaveLabel)
      } else {
        status = rec.kind === "BELUM_ABSEN" ? "Belum absen" : "Tidak Hadir"
      }
      rows.push({
        employee: e,
        day,
        status,
        checkIn: rec.checkIn,
        checkInLocation: rec.checkInLocation,
        checkOut: rec.checkOut,
        checkOutLocation: rec.checkOutLocation,
        note: [...parts, ...extra].join("; "),
      })
    }
  }

  const workbook = new ExcelJS.Workbook()
  signWorkbook(workbook)
  workbook.created = new Date()
  const exportedAt = new Date().toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
  const subtitle = options.employeeName
    ? `Periode: ${range.label} · Pegawai: ${options.employeeName}`
    : `Periode: ${range.label} · Semua pegawai`

  const writeHeader = (sheet: ExcelJS.Worksheet, title: string, headers: string[], note: string) => {
    const lastCol = headers.length
    sheet.mergeCells(1, 1, 1, lastCol)
    const t = sheet.getCell(1, 1)
    t.value = title
    t.font = { bold: true, size: 14, color: { argb: "FF0F172A" } }
    t.alignment = { horizontal: "center", vertical: "middle" }
    sheet.getRow(1).height = 22
    sheet.mergeCells(2, 1, 2, lastCol)
    const p = sheet.getCell(2, 1)
    p.value = subtitle
    p.font = { size: 11, color: { argb: "FF334155" } }
    p.alignment = { horizontal: "center" }
    sheet.mergeCells(3, 1, 3, lastCol)
    const m = sheet.getCell(3, 1)
    m.value = `Diekspor oleh ${options.exportedBy ?? "-"} pada ${exportedAt} · ${note}`
    m.font = { italic: true, size: 9, color: { argb: "FF64748B" } }
    m.alignment = { horizontal: "center", wrapText: true }
    sheet.getRow(3).height = 26
    const headerRow = sheet.getRow(5)
    headers.forEach((h, i) => {
      const cell = headerRow.getCell(i + 1)
      cell.value = h
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
      cell.fill = HEADER_FILL
      cell.alignment = { horizontal: "center", vertical: "middle" }
      cell.border = BORDER
    })
    headerRow.height = 20
    sheet.views = [{ state: "frozen", ySplit: 5 }]
    sheet.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: lastCol } }
  }

  // ── Sheet 1: Harian ──────────────────────────────────────────
  const daily = workbook.addWorksheet("Harian")
  const dailyHeaders = [
    "No", "PIN", "Nama", "Bagian", "Tanggal", "Hari", "Jam Masuk", "Lokasi Masuk", "Jam Pulang", "Lokasi Pulang", "Status", "Keterangan",
  ]
  writeHeader(
    daily,
    "KEHADIRAN HARIAN PEGAWAI",
    dailyHeaders,
    "Status dari tap mesin absensi: Tidak Hadir = hari kerja tanpa tap & tanpa izin yang disetujui. Pengajuan yang belum disetujui dicatat di Keterangan."
  )
  rows.forEach((r, i) => {
    const row = daily.getRow(6 + i)
    const values: ExcelJS.CellValue[] = [
      i + 1,
      numericOrText(pinById.get(r.employee.id) ?? ""),
      r.employee.name,
      r.employee.department,
      excelDate(r.day),
      WEEKDAYS[r.day.getDay()],
      r.checkIn ? excelTime(r.checkIn) : "-",
      r.checkInLocation ?? "-",
      r.checkOut ? excelTime(r.checkOut) : "-",
      r.checkOutLocation ?? "-",
      r.status,
      r.note,
    ]
    values.forEach((v, c) => {
      const cell = row.getCell(c + 1)
      cell.value = v
      cell.border = BORDER
      const rowFill = STATUS_FILL[r.status]
      if (rowFill) cell.fill = rowFill
    })
    row.getCell(5).numFmt = "dd/mm/yyyy"
    row.getCell(7).numFmt = "hh:mm"
    row.getCell(9).numFmt = "hh:mm"
    for (const c of [1, 2, 5, 6, 7, 9, 11]) row.getCell(c).alignment = { horizontal: "center" }
    if (r.status === "Tidak Hadir") row.getCell(11).font = { bold: true, color: { argb: "FFB91C1C" } }
  })
  const dailyWidths = [6, 8, 30, 24, 12, 10, 10, 14, 10, 14, 18, 48]
  dailyWidths.forEach((w, i) => (daily.getColumn(i + 1).width = w))

  // ── Sheet 2: Ringkasan per pegawai ───────────────────────────
  const summary = workbook.addWorksheet("Ringkasan")
  const summaryHeaders = [
    "No", "PIN", "Nama", "Bagian", "Hari Kerja", "Hadir", "Tidak Hadir", "Izin", "Tidak Tap Pulang", "Terlambat (kali)", "Tanggal Tidak Hadir",
  ]
  writeHeader(summary, "RINGKASAN KEHADIRAN", summaryHeaders, "Hari kerja dihitung sampai hari ini.")
  sortedEmployees.forEach((e, i) => {
    const own = rows.filter((r) => r.employee.id === e.id)
    const workRows = own.filter((r) => r.status !== "Libur" && r.status !== "Bukan hari kerja")
    const present = own.filter((r) => ["Hadir", "Tidak tap pulang", "Belum tap pulang"].includes(r.status))
    const absent = own.filter((r) => r.status === "Tidak Hadir")
    const record = matrix.records.get(e.id)
    const lateCount = [...(record?.values() ?? [])].filter((d) => d.kind === "HADIR" && d.late).length
    const values: ExcelJS.CellValue[] = [
      i + 1,
      numericOrText(pinById.get(e.id) ?? ""),
      e.name,
      e.department,
      workRows.length,
      present.length,
      absent.length,
      own.filter((r) => r.status === "Izin").length,
      own.filter((r) => r.status === "Tidak tap pulang").length,
      lateCount,
      absent.map((r) => r.day.toLocaleDateString("id-ID", { day: "numeric", month: "short" })).join(", "),
    ]
    const row = summary.getRow(6 + i)
    values.forEach((v, c) => {
      const cell = row.getCell(c + 1)
      cell.value = v
      cell.border = BORDER
      if (c !== 2 && c !== 3 && c !== 10) cell.alignment = { horizontal: "center" }
    })
    if (absent.length > 0) row.getCell(7).font = { bold: true, color: { argb: "FFB91C1C" } }
  })
  const summaryWidths = [6, 8, 30, 24, 11, 9, 12, 8, 16, 15, 48]
  summaryWidths.forEach((w, i) => (summary.getColumn(i + 1).width = w))

  return workbook
}
