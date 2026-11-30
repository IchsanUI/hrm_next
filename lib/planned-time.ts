// Aturan jam rencana pada pengajuan same-day (mis. Izin Meninggalkan Kantor):
// jam rencana tidak boleh lebih awal dari jam sekarang. Toleransi singkat
// supaya pegawai yang memilih "jam sekarang" lalu mengetik beberapa menit
// tidak langsung ditolak. Aman dipakai di server maupun browser.
export const PLANNED_TIME_TOLERANCE_MIN = 5

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

export function currentTimeHHmm(now: Date = new Date()) {
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
}

// Jam terendah yang masih diterima saat ini (jam sekarang dikurangi toleransi).
export function earliestAllowedTime(now: Date = new Date()) {
  const total = Math.max(0, now.getHours() * 60 + now.getMinutes() - PLANNED_TIME_TOLERANCE_MIN)
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

export function isPlannedTimeInPast(plannedHHmm: string, now: Date = new Date()) {
  return toMinutes(plannedHHmm) < toMinutes(earliestAllowedTime(now))
}
