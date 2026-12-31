import { ensureReleaseNoteDraft } from "@/lib/announcement-release"
import { runScheduledAnnouncements } from "@/lib/announcement-publish"
import { activateDueFeatures } from "@/lib/feature-activation"
import { runHolidayAnnouncements } from "@/lib/holiday-announcement"
import { runAttendanceReminders } from "@/lib/attendance/attendance-reminder"

// Penjadwal Pengumuman: tiap menit menerbitkan pengumuman TERJADWAL yang
// waktunya tiba, mengaktifkan fitur yang dijadwalkan aktif kembali
// (lib/feature-activation.ts), mengirim pengumuman hari libur yang waktunya
// tiba (lib/holiday-announcement.ts), dan (sekali per versi) membuat draf dari catatan rilis. Pola
// sama dengan lib/certification-reminder-scheduler.ts (setTimeout berantai,
// dinyalakan sekali lewat instrumentation.ts, guard globalThis untuk HMR).
const INTERVAL_MS = 60 * 1000
const FIRST_RUN_DELAY_MS = 20 * 1000

declare global {
  var __announcementSchedulerStarted: boolean | undefined
}

let isRunning = false

async function tick() {
  if (isRunning) return
  isRunning = true
  try {
    await runScheduledAnnouncements()
    await activateDueFeatures()
    await runHolidayAnnouncements()
    await ensureReleaseNoteDraft()
  } catch (err) {
    console.error("Penjadwal pengumuman gagal:", err)
  }
  // Pengingat absen masuk/pulang (lib/attendance/attendance-reminder.ts) —
  // ikut detak tiap menit ini, dipisah try/catch-nya supaya gagal di sini
  // tidak menghentikan penerbitan pengumuman (dan sebaliknya).
  try {
    await runAttendanceReminders()
  } catch (err) {
    console.error("Pengingat absen gagal:", err)
  } finally {
    isRunning = false
  }
}

function scheduleNext(delay: number) {
  const timer = setTimeout(async () => {
    await tick()
    scheduleNext(INTERVAL_MS)
  }, delay)
  timer.unref?.()
}

export function startAnnouncementScheduler() {
  if (globalThis.__announcementSchedulerStarted) return
  globalThis.__announcementSchedulerStarted = true
  scheduleNext(FIRST_RUN_DELAY_MS)
}
