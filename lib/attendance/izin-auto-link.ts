import { prisma } from "@/lib/prisma"
import { createNotification } from "@/lib/notifications"
import { formatClock, plannedMinutes, getEarlyLeaveFlags } from "@/lib/early-leave-flags"

// Menghubungkan tap mesin fingerprint ke surat izin di hari yang sama,
// dipanggil dari lib/attendance/sync.ts setiap kali data mesin tersimpan
// (otomatis maupun tombol "Ambil Data Mesin"). Hanya 2 jenis izin:
//
// 1. Izin Terlambat — kedatangan yang belum dikonfirmasi diisi dengan TAP
//    PERTAMA hari itu (keputusan: kalau ada izin terlambat, tap pertama =
//    kedatangan, walau lewat tengah hari). Siapa duluan yang menang: kalau
//    pegawai/Admin sudah konfirmasi, tap mesin cuma tersimpan sebagai absen
//    biasa dan izinnya TIDAK diubah.
// 2. Izin Pulang Cepat — jam keluar aktual diisi dengan tap pertama yang
//    memenuhi syarat (lihat pickLeaveTap), lalu tidak berubah lagi. Dicatat
//    walau izin belum di-ACC — tandanya dihitung di lib/early-leave-flags.ts.
//
// Aman dipanggil berulang (sync interval bisa tiap beberapa detik): yang
// diproses cuma izin yang kolomnya masih kosong, dan update-nya bersyarat
// (`... : null`) supaya tidak balapan dengan konfirmasi manual.

type SyncedTap = { userPin: string; logTime: Date }

// Tap sebelum jendela ini dianggap tap masuk pagi, bukan tap pulang —
// pegawai yang mengajukan sebelum sampai kantor juga tap masuk SESUDAH
// pengajuan dibuat, jadi "sesudah createdAt" saja tidak cukup.
const LEAVE_WINDOW_BEFORE_PLAN_MINUTES = 120

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function addDays(date: Date, days: number) {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function pickLeaveTap<T extends { logTime: Date }>(
  taps: T[],
  request: { createdAt: Date; plannedLeaveTime: string }
): T | null {
  const planned = plannedMinutes(request.plannedLeaveTime)
  const windowStart = new Date(startOfDay(request.createdAt))
  if (planned !== null) {
    windowStart.setMinutes(Math.max(0, planned - LEAVE_WINDOW_BEFORE_PLAN_MINUTES))
  }
  const threshold = Math.max(windowStart.getTime(), request.createdAt.getTime())
  return taps.find((t) => t.logTime.getTime() > threshold) ?? null
}

export async function linkAttendanceToIzin(records: SyncedTap[], notify: boolean) {
  if (records.length === 0) return

  const pins = Array.from(new Set(records.map((r) => r.userPin)))
  const employees = await prisma.employee.findMany({
    where: { pinAttendance: { in: pins } },
    select: { id: true, pinAttendance: true, user: { select: { id: true } } },
  })
  if (employees.length === 0) return

  let minTime = records[0].logTime.getTime()
  let maxTime = minTime
  for (const r of records) {
    minTime = Math.min(minTime, r.logTime.getTime())
    maxTime = Math.max(maxTime, r.logTime.getTime())
  }
  const rangeStart = startOfDay(new Date(minTime))
  const rangeEnd = addDays(startOfDay(new Date(maxTime)), 1)
  const employeeIds = employees.map((e) => e.id)

  // Dua query ringan untuk seluruh batch — biasanya kosong, jadi sync
  // berkala tidak terbebani.
  const [lateRequests, earlyRequests] = await Promise.all([
    prisma.lateArrivalRequest.findMany({
      where: {
        employeeId: { in: employeeIds },
        createdAt: { gte: rangeStart, lt: rangeEnd },
      },
      select: { id: true, publicId: true, employeeId: true, createdAt: true, arrivalConfirmedAt: true },
    }),
    prisma.earlyLeaveRequest.findMany({
      where: {
        employeeId: { in: employeeIds },
        createdAt: { gte: rangeStart, lt: rangeEnd },
        actualLeaveAt: null,
      },
      select: {
        id: true,
        publicId: true,
        employeeId: true,
        createdAt: true,
        plannedLeaveTime: true,
        actionUnlockedAt: true,
      },
    }),
  ])
  const pendingLate = lateRequests.filter((r) => !r.arrivalConfirmedAt)
  if (pendingLate.length === 0 && earlyRequests.length === 0) return

  // Pegawai+hari yang punya Izin Terlambat (status apa pun) — tap pertama
  // hari itu adalah kedatangan, jadi tidak boleh terbaca sebagai jam keluar
  // Izin Pulang Cepat di hari yang sama.
  const lateDays = new Set(lateRequests.map((r) => `${r.employeeId}|${startOfDay(r.createdAt).toDateString()}`))

  const employeeById = new Map(employees.map((e) => [e.id, e]))

  // Tap per (pegawai, hari) diambil dari database, bukan dari batch ini
  // saja — batch bisa cuma berisi sebagian tap hari itu.
  const tapCache = new Map<string, { logTime: Date; location: string }[]>()
  async function tapsOf(pin: string, day: Date) {
    const key = `${pin}|${day.toDateString()}`
    const cached = tapCache.get(key)
    if (cached) return cached
    const start = startOfDay(day)
    const taps = await prisma.attendanceLog.findMany({
      where: { userPin: pin, logTime: { gte: start, lt: addDays(start, 1) } },
      orderBy: { logTime: "asc" },
      select: { logTime: true, location: true },
    })
    tapCache.set(key, taps)
    return taps
  }

  const touchedDays = new Set(records.map((r) => `${r.userPin}|${startOfDay(r.logTime).toDateString()}`))

  for (const request of pendingLate) {
    const employee = employeeById.get(request.employeeId)
    const pin = employee?.pinAttendance
    if (!employee || !pin || !touchedDays.has(`${pin}|${startOfDay(request.createdAt).toDateString()}`)) continue

    const taps = await tapsOf(pin, request.createdAt)
    const first = taps.find((t) => sameDay(t.logTime, request.createdAt))
    if (!first) continue

    const result = await prisma.lateArrivalRequest.updateMany({
      where: { id: request.id, arrivalConfirmedAt: null },
      data: {
        arrivalConfirmedAt: first.logTime,
        arrivalConfirmedVia: "attendance_scrape",
        arrivalLocationLabel: `Mesin absensi ${first.location}`,
        arrivalLat: null,
        arrivalLng: null,
      },
    })

    if (result.count > 0 && notify && employee.user?.id) {
      await createNotification({
        userId: employee.user.id,
        title: "Kedatangan Terkonfirmasi Otomatis",
        message: `Kedatangan Anda pada izin terlambat tercatat otomatis pukul ${formatClock(first.logTime)} dari mesin absensi ${first.location}.`,
        link: `/pegawai/riwayat-izin/terlambat/${request.publicId}`,
      })
    }
  }

  for (const request of earlyRequests) {
    const employee = employeeById.get(request.employeeId)
    const pin = employee?.pinAttendance
    if (!employee || !pin || !touchedDays.has(`${pin}|${startOfDay(request.createdAt).toDateString()}`)) continue

    const taps = await tapsOf(pin, request.createdAt)
    const candidates = lateDays.has(`${request.employeeId}|${startOfDay(request.createdAt).toDateString()}`)
      ? taps.slice(1)
      : taps
    const tap = pickLeaveTap(candidates, request)
    if (!tap) continue

    const result = await prisma.earlyLeaveRequest.updateMany({
      where: { id: request.id, actualLeaveAt: null },
      data: { actualLeaveAt: tap.logTime, actualLeaveLocation: tap.location },
    })

    if (result.count > 0 && notify && employee.user?.id) {
      const flags = getEarlyLeaveFlags({
        actualLeaveAt: tap.logTime,
        plannedLeaveTime: request.plannedLeaveTime,
        actionUnlockedAt: request.actionUnlockedAt,
      })
      await createNotification({
        userId: employee.user.id,
        title: "Jam Keluar Tercatat",
        message:
          `Jam keluar Anda pada izin pulang cepat tercatat otomatis pukul ${formatClock(tap.logTime)} dari mesin absensi ${tap.location}.` +
          (flags.length ? ` Catatan: ${flags.join(", ")}.` : ""),
        link: `/pegawai/riwayat-izin/pulang-cepat/${request.publicId}`,
      })
    }
  }
}
