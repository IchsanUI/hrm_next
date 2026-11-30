// Logika murni untuk kalender rentang tanggal (components/range-calendar.tsx).
// Semua tanggal berupa string "YYYY-MM-DD" dan dihitung dengan UTC supaya tidak
// bergeser oleh zona waktu browser. Tanpa import prisma — aman di client.

export const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
]
export const SHORT_MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
export const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] // Senin pertama

export function toIso(year: number, monthIndex: number, day: number) {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10)
}

export function addDays(iso: string, days: number) {
  const [y, m, d] = iso.split("-").map(Number)
  return toIso(y, m - 1, d + days)
}

// 0 = Senin … 6 = Minggu
export function weekdayIndex(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7
}

export function isWeekend(iso: string) {
  return weekdayIndex(iso) >= 5
}

export function formatShort(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return `${d} ${SHORT_MONTH_NAMES[m - 1]} ${y}`
}

// Matriks bulan (baris = minggu, mulai Senin). Sel di luar bulan = null.
export function monthMatrix(year: number, monthIndex: number): (string | null)[][] {
  const first = toIso(year, monthIndex, 1)
  const lead = weekdayIndex(first)
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  const cells: (string | null)[] = Array.from({ length: lead }, () => null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(toIso(year, monthIndex, d))
  while (cells.length % 7 !== 0) cells.push(null)
  const weeks: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

export function isNonWorkingDay(iso: string, excluded: Set<string>) {
  return isWeekend(iso) || excluded.has(iso)
}

// Tanggal selesai terjauh yang masih muat dalam sisa saldo (hari kerja), dihitung
// dari tanggal mulai. Hari Sabtu/Minggu/libur tidak memakai saldo, jadi rentang
// boleh melewatinya. null bila saldo tidak dibatasi.
export function lastDateWithinBalance(
  start: string,
  balanceWorkingDays: number | null,
  excluded: Set<string>
): string | null {
  if (balanceWorkingDays === null) return null
  let used = 0
  let last = addDays(start, -1) // belum ada tanggal yang muat
  for (let i = 0; i < 400; i++) {
    const day = addDays(start, i)
    if (!isNonWorkingDay(day, excluded)) {
      if (used + 1 > balanceWorkingDays) return last
      used += 1
    }
    last = day
  }
  return last
}

export function workingDaysBetween(start: string, end: string, excluded: Set<string>) {
  if (!start || !end || end < start) return 0
  let count = 0
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (!isNonWorkingDay(day, excluded)) count += 1
  }
  return count
}
