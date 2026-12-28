import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { logActivity } from "@/lib/activity-log"
import { resolveMonthRange } from "@/lib/reports/attendance-kpi-report"
import { buildAttendanceRawExportWorkbook } from "@/lib/reports/attendance-raw-export"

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
  const pegawaiIdRaw = url.searchParams.get("pegawaiId")
  const employeeId = pegawaiIdRaw ? Number(pegawaiIdRaw) : undefined

  const workbook = await buildAttendanceRawExportWorkbook(range, employeeId)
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
    description: `${session.user.username} mengunduh data absensi mentah (${range.label})${employeeId ? ` untuk 1 pegawai (id ${employeeId})` : ""}.`,
  })

  return new NextResponse(Buffer.from(buffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Data Absensi Mentah - ${range.label}.xlsx"`,
    },
  })
}
