import { prisma } from "@/lib/prisma"
import { publishAnnouncement } from "@/lib/announcement-publish"

// Pengumuman otomatis Hari Libur Nasional: setiap tanggal libur yang punya
// "Pesan Pengumuman" diterbitkan sebagai Pengumuman (kategori Kepegawaian,
// semua pegawai) pada (tanggal libur − daysBefore hari) pukul sendHour —
// lewat jalur yang sama dengan pengumuman biasa (lonceng, push, menu
// Pengumuman, opsional disematkan di dashboard). Dijalankan penjadwal
// pengumuman tiap menit (lib/announcement-scheduler.ts). Bisa dimatikan
// lewat HolidayAnnouncementSettings.enabled.

export const HOLIDAY_ANNOUNCEMENT_MAX_DAYS_BEFORE = 7
export const HOLIDAY_ANNOUNCEMENT_SENDER = "Personalia"

export type HolidayAnnouncementConfig = {
  enabled: boolean
  daysBefore: number
  sendHour: number
  pinned: boolean
}

const DEFAULT_CONFIG: HolidayAnnouncementConfig = { enabled: false, daysBefore: 1, sendHour: 7, pinned: true }

export async function getHolidayAnnouncementSettings(): Promise<HolidayAnnouncementConfig> {
  const row = await prisma.holidayAnnouncementSettings.findUnique({ where: { id: 1 } })
  if (!row) return DEFAULT_CONFIG
  return { enabled: row.enabled, daysBefore: row.daysBefore, sendHour: row.sendHour, pinned: row.pinned }
}

// NationalHoliday.date bertipe @db.Date (tengah malam UTC) — ambil komponen
// UTC-nya sebagai tanggal kalender, lalu bentuk waktu LOKAL server.
function holidayLocalDay(date: Date) {
  return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate() }
}

export function holidaySendAt(date: Date, config: Pick<HolidayAnnouncementConfig, "daysBefore" | "sendHour">) {
  const { y, m, d } = holidayLocalDay(date)
  return new Date(y, m, d - config.daysBefore, config.sendHour, 0, 0, 0)
}

export function holidayEndOfDay(date: Date) {
  const { y, m, d } = holidayLocalDay(date)
  return new Date(y, m, d, 23, 59, 59, 999)
}

export function formatHolidayDate(date: Date) {
  const { y, m, d } = holidayLocalDay(date)
  return new Date(y, m, d).toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

// Kirim pengumuman hari libur yang waktunya sudah tiba. Tanggal libur yang
// sudah lewat tidak dikirim (mis. baru diimpor setelah harinya lewat).
export async function runHolidayAnnouncements(now = new Date()): Promise<{ sent: number }> {
  const config = await getHolidayAnnouncementSettings()
  if (!config.enabled) return { sent: 0 }

  // Kandidat: tanggal hari ini s.d. hari ini + daysBefore (dalam UTC date).
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  const lastUtc = new Date(todayUtc.getTime() + config.daysBefore * 86_400_000)
  const candidates = await prisma.nationalHoliday.findMany({
    where: {
      announcementSentAt: null,
      announcementMessage: { not: null },
      date: { gte: todayUtc, lte: lastUtc },
    },
    orderBy: { date: "asc" },
  })

  let sent = 0
  for (const holiday of candidates) {
    const message = holiday.announcementMessage?.trim()
    if (!message) continue
    if (holidaySendAt(holiday.date, config) > now) continue
    if (holidayEndOfDay(holiday.date) < now) continue

    // Klaim dulu (atomik) supaya tidak terkirim dua kali bila ada >1 proses.
    const { count } = await prisma.nationalHoliday.updateMany({
      where: { id: holiday.id, announcementSentAt: null },
      data: { announcementSentAt: now },
    })
    if (count === 0) continue

    try {
      const announcement = await prisma.announcement.create({
        data: {
          title: holiday.name.slice(0, 200),
          body: `${message}\n\nTanggal: ${formatHolidayDate(holiday.date)}`,
          category: "KEPEGAWAIAN",
          audience: "SEMUA",
          pinned: config.pinned,
          senderUnit: HOLIDAY_ANNOUNCEMENT_SENDER,
          createdByName: "Sistem (otomatis)",
          expiresAt: holidayEndOfDay(holiday.date),
        },
      })
      await publishAnnouncement(announcement.id, null)
      await prisma.nationalHoliday.update({
        where: { id: holiday.id },
        data: { announcementPublicId: announcement.publicId },
      })
      sent++
    } catch (err) {
      console.error(`Gagal mengirim pengumuman hari libur "${holiday.name}":`, err)
    }
  }
  return { sent }
}
