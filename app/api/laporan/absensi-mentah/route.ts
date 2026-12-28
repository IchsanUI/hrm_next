import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { logActivity } from "@/lib/activity-log"
import { prisma } from "@/lib/prisma"
import { resolveMonthRange } from "@/lib/reports/attendance-kpi-report"
import { buildAttendanceRawExportWorkbook } from "@/lib/reports/attendance-raw-export"

function monthLabelId(d: Date) {
  return d.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
}

// "Desember 2026", "Januari - Maret 2026", atau "November 2026 - Februari 2027".
function periodLabelId(start: Date, end: Date) {
  if (start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth()) return monthLabelId(start)
  if (start.getFullYear() === end.getFullYear()) {
    return `${start.toLocaleDateString("id-ID", { month: "long" })} - ${monthLabelId(end)}`
  }
  return `${monthLabelId(start)} - ${monthLabelId(end)}`
}

// Karakter yang tidak boleh ada di nama file Windows/macOS.
function safeFilePart(value: string) {
  return value.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim()
}

// Data mentah per tap bisa besar — batasi rentang supaya file & query tetap wajar.
const MAX_RANGE_MONTHS = 12

export async function GET(request: Request) {
  const session = await auth()
  const role = session?.user.role
  const isAdminRole = role === "SUPER_ADMIN" || role === "HR_ADMIN"
  if (!session?.user || !isAdminRole) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const url = new URL(request.url)
  const bulan = url.searchParams.get("bulan")
  const startRange = resolveMonthRange(bulan)
  const sampai = url.searchParams.get("sampai")
  let range = startRange
  if (sampai && sampai !== bulan) {
    const endRange = resolveMonthRange(sampai)
    const months =
      (endRange.start.getFullYear() - startRange.start.getFullYear()) * 12 +
      (endRange.start.getMonth() - startRange.start.getMonth())
    if (months < 0) {
      return NextResponse.json({ error: "Bulan akhir tidak boleh sebelum bulan awal." }, { status: 400 })
    }
    if (months >= MAX_RANGE_MONTHS) {
      return NextResponse.json({ error: `Rentang maksimal ${MAX_RANGE_MONTHS} bulan.` }, { status: 400 })
    }
    range = { start: startRange.start, end: endRange.end, label: `${startRange.label} - ${endRange.label}` }
  }
  const periodLabel = periodLabelId(range.start, range.end)
  range = { ...range, label: periodLabel }
  const pegawaiIdRaw = url.searchParams.get("pegawaiId")
  const employeeId = pegawaiIdRaw ? Number(pegawaiIdRaw) : undefined

  // Nama pengekspor untuk keterangan di file: nama pegawai bila akun
  // terhubung ke data pegawai, selain itu username.
  const exporter = session.user.employeeId
    ? await prisma.employee.findUnique({ where: { id: session.user.employeeId }, select: { fullName: true } })
    : null
  const exportedBy = exporter?.fullName ?? session.user.username

  const filteredEmployee = employeeId
    ? await prisma.employee.findUnique({ where: { id: employeeId }, select: { fullName: true } })
    : null

  const workbook = await buildAttendanceRawExportWorkbook(range, employeeId, exportedBy, filteredEmployee?.fullName)
  if (!workbook) {
    return NextResponse.json(
      { error: `Belum ada data absensi tersimpan untuk periode ${range.label}.` },
      { status: 404 }
    )
  }

  const buffer = await workbook.xlsx.writeBuffer()

  await logActivity({
    userId: Number(session.user.id),
    username: session.user.username,
    action: "DOWNLOAD",
    entityType: "Report",
    description: `${session.user.username} mengunduh data absensi mentah (${range.label})${filteredEmployee ? ` untuk ${filteredEmployee.fullName}` : ""}.`,
  })

  // Mis. "Data Absensi Mentah - Desember 2026.xlsx" atau
  // "Data Absensi Mentah - Desember 2026 - SHALSABILA.xlsx" (per pegawai).
  const fileName = safeFilePart(
    ["Data Absensi Mentah", periodLabel, filteredEmployee?.fullName].filter(Boolean).join(" - ")
  )
  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}.xlsx`,
    },
  })
}
