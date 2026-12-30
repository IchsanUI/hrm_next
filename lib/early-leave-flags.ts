// Tanda informasi untuk Izin Pulang Cepat yang jam keluar aktualnya sudah
// tercatat dari mesin (lihat lib/attendance/izin-auto-link.ts). Dihitung
// saat ditampilkan — bukan disimpan — supaya otomatis ikut benar kalau izin
// baru di-ACC sesudah tap-nya tersinkron.
//
// Jam dibaca pakai getter LOKAL, sama dengan AttendanceLog.logTime (lihat
// lib/attendance/day-summary.ts) — server berjalan di TZ Asia/Jakarta.

export const EARLY_LEAVE_FLAG = {
  BEFORE_APPROVAL: "Pulang sebelum izin disetujui",
  EARLIER_THAN_PLAN: "Lebih awal dari rencana",
} as const

export type EarlyLeaveFlag = (typeof EARLY_LEAVE_FLAG)[keyof typeof EARLY_LEAVE_FLAG]

export function formatClock(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

export function plannedMinutes(plannedLeaveTime: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(plannedLeaveTime.trim())
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

export function getEarlyLeaveFlags(r: {
  actualLeaveAt: Date | null
  plannedLeaveTime: string
  actionUnlockedAt: Date | null
}): EarlyLeaveFlag[] {
  if (!r.actualLeaveAt) return []
  const flags: EarlyLeaveFlag[] = []

  // Belum "boleh pulang" (tahap unlockAfter belum di-ACC) saat tap terjadi.
  if (!r.actionUnlockedAt || r.actualLeaveAt.getTime() < r.actionUnlockedAt.getTime()) {
    flags.push(EARLY_LEAVE_FLAG.BEFORE_APPROVAL)
  }

  const planned = plannedMinutes(r.plannedLeaveTime)
  const actual = r.actualLeaveAt.getHours() * 60 + r.actualLeaveAt.getMinutes()
  if (planned !== null && actual < planned) {
    flags.push(EARLY_LEAVE_FLAG.EARLIER_THAN_PLAN)
  }

  return flags
}

// Ringkasan satu baris untuk daftar Riwayat Izin / Monitoring Izin.
export function earlyLeaveSummary(r: {
  actualLeaveAt: Date | null
  plannedLeaveTime: string
  actionUnlockedAt: Date | null
  detail: string
}) {
  if (!r.actualLeaveAt) return `Pulang pukul ${r.plannedLeaveTime} — ${r.detail}`
  const flags = getEarlyLeaveFlags(r)
  const flagText = flags.length ? ` · ⚠ ${flags.join(", ")}` : ""
  return `Rencana ${r.plannedLeaveTime}, keluar ${formatClock(r.actualLeaveAt)}${flagText} — ${r.detail}`
}
