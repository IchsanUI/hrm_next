import ExcelJS from "exceljs"
import { signWorkbook } from "@/lib/app-signature"

const HEADERS = [
  "Tanggal (DD-MM-YYYY)",
  "Nama Hari Libur",
  "Kantor Tetap Masuk (Ya/Tidak)",
  "Pesan Pengumuman (opsional)",
]

// Kolom 4 dikirim sebagai Pengumuman ke semua pegawai bila fitur Pengumuman
// Hari Libur aktif (lib/holiday-announcement.ts). Kosongkan = tidak dikirim.
const EXAMPLE_ROWS: [string, string, string, string][] = [
  [
    "01-01-2026",
    "Tahun Baru Masehi",
    "Tidak",
    "Selamat Tahun Baru! Kantor libur pada tanggal ini dan kembali beroperasi normal pada hari kerja berikutnya.",
  ],
  [
    "17-08-2026",
    "Hari Kemerdekaan RI",
    "Tidak",
    "Dirgahayu Republik Indonesia! Kantor libur. Bagi pegawai yang ditugaskan upacara, harap hadir sesuai jadwal.",
  ],
  ["25-12-2026", "Hari Raya Natal", "Tidak", ""],
]

export async function buildNationalHolidayTemplateWorkbook(): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  signWorkbook(workbook)
  workbook.created = new Date()

  const sheet = workbook.addWorksheet("Hari Libur Nasional")

  const headerRow = sheet.getRow(1)
  HEADERS.forEach((label, index) => {
    const cell = headerRow.getCell(index + 1)
    cell.value = label
    cell.font = { bold: true }
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    cell.border = {
      top: { style: "thin" },
      bottom: { style: "thin" },
      left: { style: "thin" },
      right: { style: "thin" },
    }
  })
  headerRow.height = 24

  EXAMPLE_ROWS.forEach((values, rowIndex) => {
    const row = sheet.getRow(2 + rowIndex)
    values.forEach((value, colIndex) => {
      const cell = row.getCell(colIndex + 1)
      cell.value = value
      if (colIndex === 3) cell.alignment = { wrapText: true, vertical: "top" }
      cell.border = {
        top: { style: "thin" },
        bottom: { style: "thin" },
        left: { style: "thin" },
        right: { style: "thin" },
      }
    })
  })

  sheet.columns = [{ width: 20 }, { width: 32 }, { width: 26 }, { width: 60 }]

  sheet.getCell("F1").value = "Catatan:"
  sheet.getCell("F1").font = { bold: true }
  sheet.getCell("F2").value =
    "Kolom Pesan Pengumuman dikirim otomatis ke semua pegawai sebagai Pengumuman bila fitur Pengumuman Hari Libur aktif. Kosongkan bila tidak perlu."
  sheet.getCell("F3").value =
    "Tanggal yang sudah ada di sistem tidak ditimpa, kecuali pesan pengumumannya (bila diisi dan belum terkirim)."
  sheet.getColumn(6).width = 70

  return workbook
}
