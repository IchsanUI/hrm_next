import { LogIn, LogOut, MapPin } from "lucide-react"

import { cn } from "@/lib/utils"
import type { EmployeeAttendanceDayRow, EmployeeAttendanceStatus } from "@/lib/employee-dashboard-stats"

const STATUS_LABEL: Record<EmployeeAttendanceStatus, string> = {
  TERLAMBAT: "Terlambat",
  PULANG_CEPAT: "Pulang Cepat",
  TEPAT_WAKTU: "Tepat waktu",
  TIDAK_ADA_JAM_KERJA: "Jam kerja belum diatur",
}

function DateLabel({ date }: { date: Date }) {
  const weekday = date.toLocaleDateString("id-ID", { weekday: "short" })
  const rest = date.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })
  return (
    <div className="leading-tight">
      <p className="text-sm font-semibold">{rest}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">{weekday}</p>
    </div>
  )
}

function formatTime(date: Date) {
  return date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
}

function StatusBadges({ statuses }: { statuses: EmployeeAttendanceStatus[] }) {
  return (
    <div className="flex flex-wrap justify-end gap-1 sm:justify-end">
      {statuses.map((status) => (
        <span
          key={status}
          className={cn(
            "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium",
            status === "TERLAMBAT" || status === "PULANG_CEPAT"
              ? "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-400"
              : status === "TEPAT_WAKTU"
                ? "bg-primary/10 text-primary"
                : "bg-muted text-muted-foreground"
          )}
        >
          <span aria-hidden className="size-1.5 rounded-full bg-current" />
          {STATUS_LABEL[status]}
        </span>
      ))}
    </div>
  )
}

// Jam + lokasi tap-nya SATU blok — pegawai kadang tap di lokasi beda pagi
// vs sore (mis. masuk di Pusat, pulang di KAS), jadi lokasinya ditempel
// langsung ke jam yang bersangkutan, bukan satu lokasi buat seluruh hari.
function TimeWithLocation({
  icon: Icon,
  time,
  location,
  tint,
}: {
  icon: typeof LogIn
  time: string
  location: string | null
  tint: string
}) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
      <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", tint)}>
        <Icon className="size-3.5" />
      </span>
      <span className="w-11 shrink-0 text-sm font-semibold tabular-nums text-foreground">{time}</span>
      {location ? (
        <span className="flex min-w-0 items-center gap-0.5 text-xs text-muted-foreground">
          <MapPin className="size-3 shrink-0" />
          <span className="truncate">{location}</span>
        </span>
      ) : null}
    </div>
  )
}

export function EmployeeRecentAttendance({ rows }: { rows: EmployeeAttendanceDayRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Belum ada data absensi tercatat dari mesin fingerprint.
      </p>
    )
  }

  return (
    <div className="divide-y">
      {rows.map((row, index) => (
        <div
          key={index}
          className="px-1 py-3 transition-colors first:pt-0 last:pb-0 hover:bg-muted/40"
        >
          {/* Mobile (<sm): ditumpuk 2 baris — kolom grid 4-in-a-row versi
              desktop kepepet jadi terlalu sempit di layar HP, angka jamnya
              sampai ke-crop (mis. "07.10" kepotong jadi "07.1"). Baris 1:
              tanggal + status. Baris 2: jam masuk & pulang berdampingan,
              masing-masing dapat separuh lebar penuh, bukan 1fr yang
              diperas 4 kolom sekaligus. */}
          <div className="flex flex-col gap-1.5 sm:hidden">
            <div className="flex items-center justify-between gap-2">
              <DateLabel date={row.date} />
              <StatusBadges statuses={row.statuses} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <TimeWithLocation
                icon={LogIn}
                time={formatTime(row.checkIn)}
                location={row.checkInLocation}
                tint="bg-primary/10 text-primary"
              />
              <TimeWithLocation
                icon={LogOut}
                time={row.checkOut ? formatTime(row.checkOut) : "-"}
                location={row.checkOutLocation}
                tint="bg-muted text-muted-foreground"
              />
            </div>
          </div>

          {/* Desktop (sm+): satu baris 4 kolom seperti semula, cukup lebar. */}
          <div className="hidden sm:grid sm:grid-cols-[4.5rem_minmax(0,1fr)_minmax(0,1fr)_7rem] sm:items-center sm:gap-3">
            <DateLabel date={row.date} />

            <TimeWithLocation
              icon={LogIn}
              time={formatTime(row.checkIn)}
              location={row.checkInLocation}
              tint="bg-primary/10 text-primary"
            />

            <TimeWithLocation
              icon={LogOut}
              time={row.checkOut ? formatTime(row.checkOut) : "-"}
              location={row.checkOutLocation}
              tint="bg-muted text-muted-foreground"
            />

            <StatusBadges statuses={row.statuses} />
          </div>
        </div>
      ))}
    </div>
  )
}
