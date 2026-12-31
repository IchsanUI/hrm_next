import { Prisma, type AttendanceReminderType } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { createNotification } from "@/lib/notifications"
import { SHIFT_SCHEDULE_SELECT, shiftTimesForDate } from "@/lib/attendance/shift-schedule"
import { dateKey, summarizeDayTaps } from "@/lib/attendance/day-summary"
import { attendanceReminderMessage } from "@/lib/attendance/attendance-reminder-constants"

// Pengingat absen — notifikasi PRIBADI (lonceng + push), bukan pengumuman.
// Dicek tiap menit oleh lib/announcement-scheduler.ts.
//
// CHECK_IN : hari kerja, belum ada tap sama sekali, N menit setelah jam
//            masuk shift (ikut Penyesuaian Jam Kerja, mis. Ramadan).
// CHECK_OUT: sudah tap masuk tapi belum ada tap pulang (aturan titik tengah
//            shift yang sama dengan Data Absensi), N menit setelah jam pulang.
//
// Tidak dikirim kalau:
// - bukan hari kerja shift pegawai / libur nasional & cuti bersama (kantor tutup);
// - pegawai tertutup izin hari ini (disetujui ATAU masih diproses);
// - CHECK_IN: sudah mengajukan Izin Terlambat hari ini;
// - CHECK_OUT: sudah mengajukan Izin Lembur atau Pulang Cepat untuk hari ini;
// - ada mesin aktif yang belum tersinkron SESUDAH jam pengingat (mesin offline
//   → data belum lengkap → jangan kirim pengingat palsu; dicoba lagi menit
//   berikutnya selama masih dalam SEND_WINDOW_MINUTES);
// - lewat SEND_WINDOW_MINUTES dari jam pengingat (mis. server baru nyala
//   siang hari — pengingat pagi yang sudah basi tidak dikirim).
// Tiap jenis paling banyak sekali per pegawai per hari (tabel AttendanceReminder).

const SEND_WINDOW_MINUTES = 120

function shiftMinutes(date: Date) {
  return date.getUTCHours() * 60 + date.getUTCMinutes()
}

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}.${String(minutes % 60).padStart(2, "0")}`
}

export type AttendanceReminderResult = { checkIn: number; checkOut: number; skippedReason?: string }

// `employeeIds` — membatasi pegawai yang diproses (dipakai saat pengujian).
export async function runAttendanceReminders(
  now = new Date(),
  options: { employeeIds?: number[] } = {}
): Promise<AttendanceReminderResult> {
  const settings = await prisma.attendanceSettings.findUnique({ where: { id: 1 } })
  if (!settings || (!settings.checkInReminderEnabled && !settings.checkOutReminderEnabled)) {
    return { checkIn: 0, checkOut: 0, skippedReason: "nonaktif" }
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const holiday = await prisma.nationalHoliday.findFirst({ where: { date: todayUtc, isOfficeOpen: false }, select: { id: true } })
  if (holiday) return { checkIn: 0, checkOut: 0, skippedReason: "libur" }

  // Data mesin harus sudah tersinkron untuk SEMUA mesin aktif.
  const devices = await prisma.attendanceDevice.findMany({ where: { active: true }, select: { lastSyncedAt: true } })
  if (devices.length === 0) return { checkIn: 0, checkOut: 0, skippedReason: "tidak ada mesin" }
  const oldestSync = devices.some((d) => !d.lastSyncedAt)
    ? null
    : new Date(Math.min(...devices.map((d) => d.lastSyncedAt!.getTime())))
  if (!oldestSync || oldestSync < today) return { checkIn: 0, checkOut: 0, skippedReason: "data mesin belum terbaru" }
  const oldestSyncMinutes = oldestSync.getHours() * 60 + oldestSync.getMinutes()

  const employees = await prisma.employee.findMany({
    where: {
      ...(options.employeeIds ? { id: { in: options.employeeIds } } : {}),
      isDeleted: false,
      isActive: true,
      pinAttendance: { not: null },
      startDate: { lte: todayUtc },
      OR: [{ resignDate: null }, { resignDate: { gte: todayUtc } }],
      user: { is: { isActive: true } },
      workShift: { isNot: null },
    },
    select: {
      id: true,
      fullName: true,
      pinAttendance: true,
      user: { select: { id: true } },
      workShift: { select: { ...SHIFT_SCHEDULE_SELECT, workDays: true } },
    },
  })

  // Pegawai yang jam pengingatnya sudah tiba (dan belum basi), per jenis.
  type Candidate = { employee: (typeof employees)[number]; type: AttendanceReminderType; dueMinutes: number }
  const candidates: Candidate[] = []
  for (const e of employees) {
    if (!e.workShift || !e.user) continue
    const workDays = e.workShift.workDays.split(",").map(Number)
    if (!workDays.includes(today.getDay())) continue
    const shift = shiftTimesForDate(e.workShift, today)
    if (!shift) continue
    const checks: [boolean, AttendanceReminderType, number][] = [
      [settings.checkInReminderEnabled, "CHECK_IN", shiftMinutes(shift.checkInTime) + settings.checkInReminderGraceMinutes],
      [settings.checkOutReminderEnabled, "CHECK_OUT", shiftMinutes(shift.checkOutTime) + settings.checkOutReminderGraceMinutes],
    ]
    for (const [enabled, type, dueMinutes] of checks) {
      if (!enabled) continue
      if (nowMinutes < dueMinutes || nowMinutes > dueMinutes + SEND_WINDOW_MINUTES) continue
      if (oldestSyncMinutes < dueMinutes) continue // tunggu sinkron sesudah jam pengingat
      candidates.push({ employee: e, type, dueMinutes })
    }
  }
  if (candidates.length === 0) return { checkIn: 0, checkOut: 0 }

  const ids = [...new Set(candidates.map((c) => c.employee.id))]
  const pins = [...new Set(candidates.map((c) => c.employee.pinAttendance as string))]
  const dayEnd = new Date(today.getTime() + 24 * 3600_000 - 1)
  const rangeWhere = { employeeId: { in: ids }, status: { not: "REJECTED" as const }, startDate: { lte: todayUtc }, endDate: { gte: todayUtc } }
  const dateWhere = { employeeId: { in: ids }, status: { not: "REJECTED" as const }, date: todayUtc }
  const createdTodayWhere = { employeeId: { in: ids }, status: { not: "REJECTED" as const }, createdAt: { gte: today, lte: dayEnd } }
  const sel = { employeeId: true } as const

  const [logs, sent, ...leaveGroups] = await Promise.all([
    prisma.attendanceLog.findMany({
      where: { userPin: { in: pins }, logTime: { gte: today, lte: dayEnd } },
      select: { userPin: true, logTime: true, location: true },
      orderBy: { logTime: "asc" },
    }),
    prisma.attendanceReminder.findMany({ where: { employeeId: { in: ids }, date: todayUtc }, select: { employeeId: true, type: true } }),
    // Izin yang membuat pegawai memang tidak perlu tap hari ini (dua jenis).
    prisma.cutiRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.cutiBesarRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.unpaidLeaveRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.maternityLeaveRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.specialLeaveRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.sickLeaveRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.dispensationRequest.findMany({ where: rangeWhere, select: sel }),
    prisma.offSiteAttendanceRequest.findMany({ where: dateWhere, select: sel }),
    prisma.attendanceStatementRequest.findMany({ where: dateWhere, select: sel }),
  ])
  const [lateArrivals, overtimes, earlyLeaves] = await Promise.all([
    prisma.lateArrivalRequest.findMany({ where: createdTodayWhere, select: sel }),
    prisma.overtimeRequest.findMany({ where: dateWhere, select: sel }),
    prisma.earlyLeaveRequest.findMany({ where: createdTodayWhere, select: sel }),
  ])

  const onLeave = new Set(leaveGroups.flat().map((r) => r.employeeId))
  const hasLateArrival = new Set(lateArrivals.map((r) => r.employeeId))
  const hasOvertimeOrEarly = new Set([...overtimes, ...earlyLeaves].map((r) => r.employeeId))
  const alreadySent = new Set(sent.map((s) => `${s.employeeId}:${s.type}`))
  const todayKey = dateKey(today)
  const tapsByPin = new Map<string, { logTime: Date; location: string }[]>()
  for (const l of logs) {
    if (dateKey(l.logTime) !== todayKey) continue
    const list = tapsByPin.get(l.userPin)
    if (list) list.push({ logTime: l.logTime, location: l.location })
    else tapsByPin.set(l.userPin, [{ logTime: l.logTime, location: l.location }])
  }

  const result: AttendanceReminderResult = { checkIn: 0, checkOut: 0 }
  for (const c of candidates) {
    const e = c.employee
    if (alreadySent.has(`${e.id}:${c.type}`) || onLeave.has(e.id)) continue
    const taps = tapsByPin.get(e.pinAttendance as string) ?? []
    if (c.type === "CHECK_IN") {
      if (taps.length > 0 || hasLateArrival.has(e.id)) continue
    } else {
      if (taps.length === 0 || hasOvertimeOrEarly.has(e.id)) continue
      if (summarizeDayTaps(taps, e.workShift).checkOut) continue
    }

    // Klaim dulu (unique constraint) — kalau gagal, sudah dikirim proses lain.
    try {
      await prisma.attendanceReminder.create({ data: { employeeId: e.id, date: todayUtc, type: c.type } })
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") continue
      throw err
    }
    const content = attendanceReminderMessage(c.type, e.fullName, clock(c.dueMinutes), now)
    await createNotification({ userId: e.user!.id, ...content })
    if (c.type === "CHECK_IN") result.checkIn++
    else result.checkOut++
  }

  if (result.checkIn + result.checkOut > 0) {
    const parts = [
      result.checkIn ? `${result.checkIn} pengingat absen masuk` : null,
      result.checkOut ? `${result.checkOut} pengingat absen pulang` : null,
    ].filter(Boolean)
    await logActivity({
      userId: null,
      username: "system",
      action: "CREATE",
      entityType: "AttendanceReminder",
      description: `Mengirim ${parts.join(" dan ")} ke pegawai.`,
    })
  }
  return result
}
