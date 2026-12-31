import { prisma } from "@/lib/prisma"
import { getHolidayExclusionSet } from "@/lib/leave-balance"
import { countWorkingDays } from "@/lib/working-days"

// Data Dashboard Izin — agregat pengajuan izin per pegawai/jenis/bagian/bulan.
// Sumbernya tabel pengajuan izin (bukan data mesin absensi seperti Dashboard
// Absensi), jadi yang diukur adalah "seberapa sering pegawai MENGAJUKAN izin".
//
// Aturan hitung:
// - Pengajuan DITOLAK tidak dihitung di peringkat/tren (hanya di jumlah
//   "ditolak"). Menunggu approval & sudah disetujui dihitung.
// - Bulan sebuah pengajuan = tanggal izinnya: tanggal lembur, tanggal
//   kejadian (izin tidak absen/absen di luar kantor), tanggal pengajuan
//   untuk izin harian (terlambat, pulang cepat, meninggalkan kantor), atau
//   rentang tanggal untuk izin tidak masuk (dipotong per bulan, dihitung
//   hari kerjanya — Sabtu/Minggu & hari libur dikecualikan).

export type IzinDashboardKind =
  | "lembur"
  | "terlambat"
  | "pulang_cepat"
  | "meninggalkan_kantor"
  | "tidak_masuk"
  | "cuti_panjang"
  | "tidak_absen"
  | "absen_luar_kantor"

type Employee = { id: number; publicId: string; fullName: string; department: { name: string } }

type IzinEvent = {
  kind: IzinDashboardKind
  typeLabel: string // jenis spesifik, mis. "Izin Sakit"
  employee: Employee
  monthKey: string // "YYYY-MM"
  rejected: boolean
  pending: boolean
  lateSubmitted: boolean
  days: number // hari kerja (izin tidak masuk/cuti panjang), selain itu 0
  hours: number // jam aktual lembur, selain itu 0
  note?: string // sub-kategori, mis. "Pribadi"/"Dinas"
}

export type IzinRankRow = {
  employeeId: number
  publicId: string
  name: string
  department: string
  count: number
  days: number
  hours: number
  breakdown: { label: string; count: number }[]
}

export type IzinMonthTrend = {
  year: number
  month: number
  total: number
  lembur: number
  lemburHours: number
  terlambat: number
  tidakMasukDays: number
}

const MONTH_KEY = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, "0")}`
const localMonthKey = (d: Date) => MONTH_KEY(d.getFullYear(), d.getMonth())
const utcMonthKey = (d: Date) => MONTH_KEY(d.getUTCFullYear(), d.getUTCMonth())

const OFFICE_EXIT_NOTE: Record<string, string> = { PRIBADI: "Pribadi", DINAS: "Dinas" }

export async function getIzinDashboardData(opts: { year: number; month: number; departmentId?: number }) {
  const { year, month, departmentId } = opts
  // Jendela 12 bulan sampai bulan terpilih (untuk tren).
  const localStart = new Date(year, month - 11, 1)
  const localEnd = new Date(year, month + 1, 0, 23, 59, 59, 999)
  const dateStart = new Date(Date.UTC(year, month - 11, 1))
  const dateEnd = new Date(Date.UTC(year, month + 1, 0))

  const employeeWhere = departmentId ? { employee: { departmentId } } : {}
  const employeeSelect = {
    employee: { select: { id: true, publicId: true, fullName: true, department: { select: { name: true } } } },
  }
  const byCreated = { ...employeeWhere, createdAt: { gte: localStart, lte: localEnd } }
  const byDate = { ...employeeWhere, date: { gte: dateStart, lte: dateEnd } }
  const byRange = { ...employeeWhere, startDate: { lte: dateEnd }, endDate: { gte: dateStart } }
  const rangeSelect = { startDate: true, endDate: true, status: true, ...employeeSelect }

  const [
    overtime,
    late,
    earlyLeave,
    officeExit,
    statement,
    offSite,
    sick,
    cuti,
    dispensation,
    unpaid,
    cutiBesar,
    maternity,
    special,
    excluded,
  ] = await Promise.all([
    prisma.overtimeRequest.findMany({
      where: byDate,
      select: { date: true, status: true, lateSubmitted: true, actualHours: true, ...employeeSelect },
    }),
    prisma.lateArrivalRequest.findMany({
      where: byCreated,
      select: { createdAt: true, status: true, lateSubmitted: true, ...employeeSelect },
    }),
    prisma.earlyLeaveRequest.findMany({
      where: byCreated,
      select: { createdAt: true, status: true, lateSubmitted: true, ...employeeSelect },
    }),
    prisma.officeExitRequest.findMany({
      where: byCreated,
      select: { createdAt: true, status: true, lateSubmitted: true, category: true, ...employeeSelect },
    }),
    prisma.attendanceStatementRequest.findMany({ where: byDate, select: { date: true, status: true, ...employeeSelect } }),
    prisma.offSiteAttendanceRequest.findMany({ where: byDate, select: { date: true, status: true, ...employeeSelect } }),
    prisma.sickLeaveRequest.findMany({ where: byRange, select: { ...rangeSelect, lateSubmitted: true } }),
    prisma.cutiRequest.findMany({ where: byRange, select: rangeSelect }),
    prisma.dispensationRequest.findMany({ where: byRange, select: rangeSelect }),
    prisma.unpaidLeaveRequest.findMany({ where: byRange, select: rangeSelect }),
    prisma.cutiBesarRequest.findMany({ where: byRange, select: rangeSelect }),
    prisma.maternityLeaveRequest.findMany({ where: byRange, select: { ...rangeSelect, type: true } }),
    prisma.specialLeaveRequest.findMany({ where: byRange, select: { ...rangeSelect, type: true } }),
    getHolidayExclusionSet(year - 1, year),
  ])

  const events: IzinEvent[] = []
  const base = (r: { status: string; employee: Employee; lateSubmitted?: boolean }) => ({
    employee: r.employee,
    rejected: r.status === "REJECTED",
    pending: r.status === "PENDING_APPROVAL" || r.status === "REVISI",
    lateSubmitted: r.lateSubmitted ?? false,
    days: 0,
    hours: 0,
  })

  for (const r of overtime) {
    events.push({
      ...base(r),
      kind: "lembur",
      typeLabel: "Izin Lembur",
      monthKey: utcMonthKey(r.date),
      hours: r.status === "COMPLETED" ? (r.actualHours ?? 0) : 0,
    })
  }
  for (const r of late) {
    events.push({ ...base(r), kind: "terlambat", typeLabel: "Izin Terlambat", monthKey: localMonthKey(r.createdAt) })
  }
  for (const r of earlyLeave) {
    events.push({ ...base(r), kind: "pulang_cepat", typeLabel: "Izin Pulang Cepat", monthKey: localMonthKey(r.createdAt) })
  }
  for (const r of officeExit) {
    events.push({
      ...base(r),
      kind: "meninggalkan_kantor",
      typeLabel: "Izin Meninggalkan Kantor",
      monthKey: localMonthKey(r.createdAt),
      note: OFFICE_EXIT_NOTE[r.category],
    })
  }
  for (const r of statement) {
    events.push({ ...base(r), kind: "tidak_absen", typeLabel: "Izin Tidak Absen", monthKey: utcMonthKey(r.date) })
  }
  for (const r of offSite) {
    events.push({ ...base(r), kind: "absen_luar_kantor", typeLabel: "Izin Absen Diluar Kantor", monthKey: utcMonthKey(r.date) })
  }

  // Izin berbentuk rentang tanggal: dipecah per bulan yang dilaluinya.
  const pushRange = (
    r: { startDate: Date; endDate: Date; status: string; employee: Employee; lateSubmitted?: boolean },
    kind: IzinDashboardKind,
    typeLabel: string
  ) => {
    let y = r.startDate.getUTCFullYear()
    let m = r.startDate.getUTCMonth()
    while (Date.UTC(y, m, 1) <= r.endDate.getTime()) {
      const from = new Date(Math.max(r.startDate.getTime(), Date.UTC(y, m, 1), dateStart.getTime()))
      const to = new Date(Math.min(r.endDate.getTime(), Date.UTC(y, m + 1, 0), dateEnd.getTime()))
      if (from <= to) {
        events.push({
          ...base(r),
          kind,
          typeLabel,
          monthKey: MONTH_KEY(y, m),
          days: countWorkingDays(from, to, excluded),
        })
      }
      m += 1
      if (m > 11) {
        m = 0
        y += 1
      }
    }
  }
  for (const r of sick) pushRange(r, "tidak_masuk", "Izin Sakit")
  for (const r of cuti) pushRange(r, "tidak_masuk", "Cuti Tahunan")
  for (const r of dispensation) pushRange(r, "tidak_masuk", "Dispensasi")
  for (const r of unpaid) pushRange(r, "tidak_masuk", "Cuti Di Luar Tanggungan")
  for (const r of cutiBesar) pushRange(r, "cuti_panjang", "Cuti Besar")
  for (const r of maternity) pushRange(r, "cuti_panjang", r.type === "BERSALIN" ? "Cuti Bersalin" : "Cuti Gugur Kandungan")
  for (const r of special) pushRange(r, "cuti_panjang", r.type === "HAJI" ? "Cuti Khusus Haji" : "Cuti Khusus Umroh")

  const selectedKey = MONTH_KEY(year, month)
  const monthEvents = events.filter((e) => e.monthKey === selectedKey)
  const counted = monthEvents.filter((e) => !e.rejected)

  const rank = (match: (e: IzinEvent) => boolean, breakdownOf: (e: IzinEvent) => string | undefined) => {
    const map = new Map<number, IzinRankRow & { breakdownMap: Map<string, number> }>()
    for (const e of counted) {
      if (!match(e)) continue
      let row = map.get(e.employee.id)
      if (!row) {
        row = {
          employeeId: e.employee.id,
          publicId: e.employee.publicId,
          name: e.employee.fullName,
          department: e.employee.department.name,
          count: 0,
          days: 0,
          hours: 0,
          breakdown: [],
          breakdownMap: new Map(),
        }
        map.set(e.employee.id, row)
      }
      row.count += 1
      row.days += e.days
      row.hours += e.hours
      const label = breakdownOf(e)
      if (label) row.breakdownMap.set(label, (row.breakdownMap.get(label) ?? 0) + 1)
    }
    return [...map.values()]
      .map(({ breakdownMap, ...row }) => ({
        ...row,
        breakdown: [...breakdownMap.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count),
      }))
      .sort((a, b) => b.count - a.count || b.days - a.days || b.hours - a.hours || a.name.localeCompare(b.name))
  }

  const sum = (list: IzinEvent[], pick: (e: IzinEvent) => number) => list.reduce((acc, e) => acc + pick(e), 0)
  const ofKind = (kind: IzinDashboardKind) => counted.filter((e) => e.kind === kind)

  const totals = {
    submitted: monthEvents.length,
    counted: counted.length,
    rejected: monthEvents.filter((e) => e.rejected).length,
    pending: counted.filter((e) => e.pending).length,
    lateSubmitted: counted.filter((e) => e.lateSubmitted).length,
    lembur: ofKind("lembur").length,
    lemburHours: sum(ofKind("lembur"), (e) => e.hours),
    terlambat: ofKind("terlambat").length,
    tidakMasuk: ofKind("tidak_masuk").length,
    tidakMasukDays: sum(ofKind("tidak_masuk"), (e) => e.days),
    pulangCepat: ofKind("pulang_cepat").length,
    meninggalkanKantor: ofKind("meninggalkan_kantor").length,
  }

  // Komposisi per jenis spesifik (mis. Izin Sakit vs Cuti Tahunan dipisah).
  const typeMap = new Map<string, { label: string; count: number; days: number }>()
  for (const e of counted) {
    const row = typeMap.get(e.typeLabel) ?? { label: e.typeLabel, count: 0, days: 0 }
    row.count += 1
    row.days += e.days
    typeMap.set(e.typeLabel, row)
  }
  const byType = [...typeMap.values()].sort((a, b) => b.count - a.count)

  const deptMap = new Map<string, { name: string; count: number; employees: Set<number> }>()
  for (const e of counted) {
    const name = e.employee.department.name
    const row = deptMap.get(name) ?? { name, count: 0, employees: new Set<number>() }
    row.count += 1
    row.employees.add(e.employee.id)
    deptMap.set(name, row)
  }
  const byDepartment = [...deptMap.values()]
    .map((d) => ({ name: d.name, count: d.count, employees: d.employees.size }))
    .sort((a, b) => b.count - a.count)

  const trend: IzinMonthTrend[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(year, month - 11 + i, 1)
    const key = MONTH_KEY(d.getFullYear(), d.getMonth())
    const list = events.filter((e) => e.monthKey === key && !e.rejected)
    const lembur = list.filter((e) => e.kind === "lembur")
    return {
      year: d.getFullYear(),
      month: d.getMonth(),
      total: list.length,
      lembur: lembur.length,
      lemburHours: sum(lembur, (e) => e.hours),
      terlambat: list.filter((e) => e.kind === "terlambat").length,
      tidakMasukDays: sum(
        list.filter((e) => e.kind === "tidak_masuk"),
        (e) => e.days
      ),
    }
  })

  return {
    totals,
    top: {
      lembur: rank((e) => e.kind === "lembur", () => undefined),
      terlambat: rank((e) => e.kind === "terlambat", () => undefined),
      tidakMasuk: rank((e) => e.kind === "tidak_masuk", (e) => e.typeLabel),
      pulangCepat: rank((e) => e.kind === "pulang_cepat", () => undefined),
      meninggalkanKantor: rank((e) => e.kind === "meninggalkan_kantor", (e) => e.note),
      tidakAbsen: rank((e) => e.kind === "tidak_absen", () => undefined),
      lateSubmitted: rank((e) => e.lateSubmitted, (e) => e.typeLabel),
    },
    byType,
    byDepartment,
    trend,
  }
}
