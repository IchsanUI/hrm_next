import ExcelJS from "exceljs"

import { prisma } from "@/lib/prisma"
import type { MonthRange } from "@/lib/reports/attendance-kpi-report"
import { signWorkbook } from "@/lib/app-signature"

const HEADER_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } }
// Belang soft untuk baris genap — mudah dibaca tanpa mencolok saat dicetak.
const STRIPE_FILL: ExcelJS.Fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } }
const BORDER_COLOR = { argb: "FFCBD5E1" }
const BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: BORDER_COLOR },
  bottom: { style: "thin", color: BORDER_COLOR },
  left: { style: "thin", color: BORDER_COLOR },
  right: { style: "thin", color: BORDER_COLOR },
}

// Excel menyimpan tanggal/jam sebagai serial tanpa zona waktu; ExcelJS
// mengonversi Date memakai komponen UTC. Jadi komponen waktu LOKAL server
// (sama dengan yang tampil di aplikasi) disalin ke Date UTC supaya sel
// Excel menampilkan jam yang sama persis dengan di mesin.
function excelDate(d: Date) {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

function excelTime(d: Date) {
  return new Date(Date.UTC(1899, 11, 30, d.getHours(), d.getMinutes(), d.getSeconds()))
}

function numericOrText(value: string) {
  return /^\d+$/.test(value) ? Number(value) : value
}

// Ekspor APA ADANYA baris AttendanceLog yang sudah tersimpan lokal (bukan
// scraping baru, bukan agregat per-pegawai kayak Laporan Kehadiran) — buat
// kebutuhan audit/arsip data mentah. Return null kalau tidak ada satu pun
// baris di rentang tanggal itu, dipakai route buat kasih pesan "belum ada
// data" alih-alih file Excel kosong.
export async function buildAttendanceRawExportWorkbook(
  range: Pick<MonthRange, "start" | "end" | "label">,
  // Filter opsional — kalau diisi, ekspor cuma berisi tap milik SATU
  // pegawai ini. Diterima sebagai employeeId (bukan langsung userPin/nama
  // mesin) karena opsi Nama di modal-nya sengaja diambil dari data
  // kepegawaian (Employee.pinAttendance), bukan dari nilai `name` mentah
  // di AttendanceLog yang bisa beda ejaan/kapital dari mesin per pegawai.
  employeeId?: number,
  // Nama pengekspor untuk baris keterangan di atas tabel (jejak audit).
  exportedBy?: string,
  // Nama pegawai bila ekspor difilter per pegawai — tampil di keterangan.
  employeeName?: string
): Promise<ExcelJS.Workbook | null> {
  let filterPin: string | undefined
  if (employeeId) {
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { pinAttendance: true },
    })
    if (!employee?.pinAttendance) return null
    filterPin = employee.pinAttendance
  }

  const logs = await prisma.attendanceLog.findMany({
    where: {
      logTime: { gte: range.start, lte: range.end },
      ...(filterPin ? { userPin: filterPin } : {}),
    },
    // Diurutkan per Nama (Mesin) — memudahkan audit/pencarian satu pegawai
    // dari banyak baris tap tanpa harus scroll bolak-balik cari nama yang
    // sama di tanggal berbeda (sebelumnya diurutkan per Waktu, jadi baris
    // satu pegawai tersebar di seluruh periode).
    orderBy: [{ name: "asc" }, { logTime: "asc" }],
  })
  if (logs.length === 0) return null

  const pins = Array.from(new Set(logs.map((l) => l.userPin)))
  const employees = await prisma.employee.findMany({
    where: { pinAttendance: { in: pins } },
    select: { pinAttendance: true, fullName: true },
  })
  const employeeByPin = new Map(employees.map((e) => [e.pinAttendance as string, e.fullName]))

  const workbook = new ExcelJS.Workbook()
  signWorkbook(workbook)
  workbook.created = new Date()
  const sheet = workbook.addWorksheet("Data Absensi Mentah")

  // Kolom mengikuti ekspor mesin/sistem lama (No, PIN, Nama, Lokasi,
  // Tanggal, Jam, Verifikasi, Tipe); Tanggal & Jam berupa nilai tanggal/jam
  // Excel asli supaya bisa diurutkan/difilter/dihitung. Di atas tabel ada
  // judul + keterangan periode & siapa/kapan mengekspor.
  const headers = ["No", "PIN", "Nama", "Lokasi", "Tanggal", "Jam", "Verifikasi", "Tipe"]
  const lastCol = headers.length

  sheet.mergeCells(1, 1, 1, lastCol)
  const title = sheet.getCell(1, 1)
  title.value = "DATA ABSENSI MENTAH"
  title.font = { bold: true, size: 14, color: { argb: "FF0F172A" } }
  title.alignment = { horizontal: "center", vertical: "middle" }
  sheet.getRow(1).height = 22

  sheet.mergeCells(2, 1, 2, lastCol)
  const period = sheet.getCell(2, 1)
  period.value = employeeName ? `Periode: ${range.label} · Pegawai: ${employeeName}` : `Periode: ${range.label} · Semua pegawai`
  period.font = { size: 11, color: { argb: "FF334155" } }
  period.alignment = { horizontal: "center" }

  const now = new Date()
  const exportedAt = now.toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
  sheet.mergeCells(3, 1, 3, lastCol)
  const meta = sheet.getCell(3, 1)
  meta.value = `Diekspor oleh ${exportedBy ?? "-"} pada ${exportedAt} · ${logs.length} baris`
  meta.font = { italic: true, size: 9, color: { argb: "FF64748B" } }
  meta.alignment = { horizontal: "center" }

  const HEADER_ROW = 5
  const headerRow = sheet.getRow(HEADER_ROW)
  headers.forEach((label, i) => {
    const cell = headerRow.getCell(i + 1)
    cell.value = label
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } }
    cell.fill = HEADER_FILL
    cell.alignment = { horizontal: "center", vertical: "middle" }
    cell.border = BORDER
  })
  headerRow.height = 20

  logs.forEach((log, index) => {
    const row = sheet.getRow(HEADER_ROW + 1 + index)
    row.values = [
      index + 1,
      numericOrText(log.userPin),
      log.name || employeeByPin.get(log.userPin) || "",
      log.location,
      excelDate(log.logTime),
      excelTime(log.logTime),
      log.verifyType,
      numericOrText(String(log.logType)),
    ]
    // Format per sel (bukan via sheet.columns) — lebih pasti terpakai.
    row.getCell(5).numFmt = "dd/mm/yyyy"
    row.getCell(6).numFmt = "hh:mm:ss"
    const fill = index % 2 === 1 ? STRIPE_FILL : undefined
    for (let c = 1; c <= lastCol; c++) {
      const cell = row.getCell(c)
      cell.border = BORDER
      if (fill) cell.fill = fill
      if (c === 1 || c === 2 || c === 5 || c === 6 || c === 8) cell.alignment = { horizontal: "center" }
    }
  })

  sheet.columns = [
    { width: 7 },
    { width: 9 },
    { width: 28 },
    { width: 14 },
    { width: 14 },
    { width: 12 },
    { width: 14 },
    { width: 9 },
  ]
  sheet.views = [{ state: "frozen", ySplit: HEADER_ROW }]
  sheet.autoFilter = {
    from: { row: HEADER_ROW, column: 1 },
    to: { row: HEADER_ROW + logs.length, column: lastCol },
  }
  sheet.pageSetup = { orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}` }

  return workbook
}
