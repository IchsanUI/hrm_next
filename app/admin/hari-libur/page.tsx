import { prisma } from "@/lib/prisma"
import { getHolidayAnnouncementSettings, holidayEndOfDay, holidaySendAt } from "@/lib/holiday-announcement"
import { Breadcrumb } from "@/components/breadcrumb"
import { NationalHolidaysTable } from "@/components/national-holidays-table"
import { HolidayAnnouncementSettingsCard } from "@/components/holiday-announcement-settings-card"

export default async function HariLiburPage() {
  const [holidays, announcementConfig] = await Promise.all([
    prisma.nationalHoliday.findMany({ orderBy: { date: "asc" } }),
    getHolidayAnnouncementSettings(),
  ])

  const now = new Date()
  const rows = holidays.map((h) => ({
    id: h.id,
    date: h.date,
    name: h.name,
    isOfficeOpen: h.isOfficeOpen,
    announcementMessage: h.announcementMessage,
    announcementSentAt: h.announcementSentAt,
    announcementPublicId: h.announcementPublicId,
    // Perkiraan waktu kirim untuk ditampilkan di tabel (mengikuti pengaturan saat ini).
    announcementSendAt: holidaySendAt(h.date, announcementConfig),
    holidayPassed: holidayEndOfDay(h.date) < now,
  }))

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Hari Libur Nasional" },
        ]}
      />
      <h1 className="mb-6 text-2xl font-semibold">Hari Libur Nasional</h1>
      <HolidayAnnouncementSettingsCard initial={announcementConfig} />
      <NationalHolidaysTable holidays={rows} announcementEnabled={announcementConfig.enabled} />
    </div>
  )
}
