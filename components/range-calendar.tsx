"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import type { HolidayInRange } from "@/lib/leave-balance"
import {
  MONTH_NAMES,
  WEEKDAY_LABELS,
  formatShort,
  isNonWorkingDay,
  isWeekend,
  lastDateWithinBalance,
  monthMatrix,
  toIso,
} from "@/lib/range-calendar"
import { cn } from "@/lib/utils"

// Kalender rentang tanggal buatan sendiri (tanpa pustaka): klik tanggal mulai lalu
// tanggal selesai, dengan pratinjau saat kursor/jari bergerak. Aturannya:
//  - tanggal sebelum `minDate` tidak bisa dipilih;
//  - bila `balance` (sisa saldo hari kerja) diberikan, tanggal selesai dibatasi
//    sampai hari terakhir yang masih muat saldo (Sabtu/Minggu/libur tidak memakai saldo);
//  - akhir pekan diredupkan, hari libur nasional ditandai merah beserta namanya.
// Tata letak mengikuti LEBAR WADAH (diukur dengan ResizeObserver): sempit/HP = satu
// bulan penuh, lebar = dua bulan berdampingan. Sengaja BUKAN container query CSS —
// container-type membuat tinggi kalender runtuh jadi 0 di Chrome setelah tanggal dipilih.
const TWO_MONTHS_MIN_WIDTH = 640
export function RangeCalendar({
  start,
  end,
  onChange,
  minDate,
  holidays,
  balance = null,
  disabled = false,
}: {
  start: string
  end: string
  onChange: (start: string, end: string) => void
  minDate: string
  holidays: HolidayInRange[]
  balance?: number | null
  disabled?: boolean
}) {
  const initial = (start || minDate).split("-").map(Number)
  const [view, setView] = useState({ year: initial[0], month: initial[1] - 1 })
  const [hover, setHover] = useState("")
  const wrapRef = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(false)

  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const measure = () => setWide(el.clientWidth >= TWO_MONTHS_MIN_WIDTH)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const holidayByDate = useMemo(() => new Map(holidays.map((h) => [h.date, h])), [holidays])
  // Hari libur yang kantornya tutup = tidak memakai saldo (sama dengan perhitungan cuti).
  const excluded = useMemo(() => new Set(holidays.filter((h) => !h.isOfficeOpen).map((h) => h.date)), [holidays])

  const awaitingEnd = !!start && !end
  const limitEnd = useMemo(
    () => (awaitingEnd ? lastDateWithinBalance(start, balance, excluded) : null),
    [awaitingEnd, start, balance, excluded]
  )
  const exhausted = balance !== null && balance <= 0

  function isDisabled(iso: string) {
    if (disabled || exhausted || iso < minDate) return true
    // Setelah tanggal mulai dipilih: sesudah batas saldo tidak bisa jadi tanggal selesai.
    if (awaitingEnd && iso >= start && limitEnd !== null && iso > limitEnd) return true
    return false
  }

  function pick(iso: string) {
    if (isDisabled(iso)) return
    if (!start || end || iso < start) onChange(iso, "") // mulai baru
    else onChange(start, iso)
  }

  const previewEnd = end || (awaitingEnd && hover && hover >= start && !isDisabled(hover) ? hover : "")
  const minMonth = minDate.split("-").map(Number)
  const atMinMonth = view.year === minMonth[0] && view.month <= minMonth[1] - 1
  const now = new Date()
  const today = toIso(now.getFullYear(), now.getMonth(), now.getDate())

  function shiftMonth(delta: number) {
    const d = new Date(Date.UTC(view.year, view.month + delta, 1))
    setView({ year: d.getUTCFullYear(), month: d.getUTCMonth() })
  }

  const second = new Date(Date.UTC(view.year, view.month + 1, 1))
  const months = [
    { year: view.year, month: view.month },
    ...(wide ? [{ year: second.getUTCFullYear(), month: second.getUTCMonth() }] : []), // bulan kedua hanya di wadah lebar
  ]

  function renderMonth(year: number, month: number) {
    const weeks = monthMatrix(year, month)
    return (
      <div>
        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
          {WEEKDAY_LABELS.map((label) => (
            <div key={label} className="py-1">
              {label}
            </div>
          ))}
        </div>
        <div aria-label={`Kalender ${MONTH_NAMES[month]} ${year}`} className="grid">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7">
              {week.map((iso, ci) => {
                if (!iso) return <div key={ci} className="h-11" />
                const holiday = holidayByDate.get(iso)
                const off = isNonWorkingDay(iso, excluded)
                const isStart = iso === start
                const isEnd = iso === (end || (previewEnd && previewEnd !== start ? previewEnd : ""))
                const inRange = !!start && !!previewEnd && iso > start && iso < previewEnd
                const hasSpan = !!start && !!previewEnd && previewEnd > start
                const dis = isDisabled(iso)
                const selected = isStart || (!!end && iso === end)
                return (
                  <div
                    key={ci}
                    className={cn(
                      "relative flex h-11 items-center justify-center",
                      inRange && "bg-primary/10",
                      hasSpan && isStart && "bg-gradient-to-r from-transparent from-50% to-primary/10 to-50%",
                      hasSpan && isEnd && "bg-gradient-to-l from-transparent from-50% to-primary/10 to-50%"
                    )}
                  >
                    <button
                      type="button"
                      disabled={dis}
                      onClick={() => pick(iso)}
                      onMouseEnter={() => setHover(iso)}
                      onFocus={() => setHover(iso)}
                      aria-label={`${formatShort(iso)}${holiday ? `, ${holiday.name}` : isWeekend(iso) ? ", akhir pekan" : ""}`}
                      aria-pressed={selected}
                      title={holiday ? holiday.name : isWeekend(iso) ? "Akhir pekan (tidak memotong saldo)" : undefined}
                      className={cn(
                        "relative flex size-10 items-center justify-center rounded-lg text-sm tabular-nums transition-colors",
                        !dis && !selected && "hover:bg-muted",
                        off && !selected && "text-muted-foreground",
                        holiday && !holiday.isOfficeOpen && !selected && "font-medium text-destructive",
                        iso === today && !selected && "ring-1 ring-primary",
                        selected && "bg-primary font-semibold text-primary-foreground",
                        isEnd && !selected && "bg-primary/25 font-semibold",
                        dis && "cursor-not-allowed opacity-30"
                      )}
                    >
                      {Number(iso.slice(8))}
                      {holiday ? (
                        <span
                          aria-hidden
                          className={cn(
                            "absolute bottom-1 size-1 rounded-full",
                            selected ? "bg-primary-foreground" : "bg-destructive"
                          )}
                        />
                      ) : null}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    )
  }

  const navButton =
    "flex size-8 shrink-0 items-center justify-center rounded-lg border hover:bg-muted disabled:pointer-events-none disabled:opacity-40"

  return (
    <div ref={wrapRef} className="w-full" onMouseLeave={() => setHover("")}>
      <div className="rounded-xl border bg-card p-3 sm:p-4">
        <div className={cn("grid gap-x-8 gap-y-4", wide && "grid-cols-2")}>
          {months.map((m, i) => (
            <div key={`${m.year}-${m.month}`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                {i === 0 ? (
                  <button
                    type="button"
                    onClick={() => shiftMonth(-1)}
                    disabled={atMinMonth}
                    aria-label="Bulan sebelumnya"
                    className={navButton}
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                ) : (
                  <span className="size-8" aria-hidden />
                )}
                <p className="text-sm font-semibold">
                  {MONTH_NAMES[m.month]} {m.year}
                </p>
                {/* Panah berikutnya ada di bulan terakhir yang tampil. */}
                {i === months.length - 1 ? (
                  <button type="button" onClick={() => shiftMonth(1)} aria-label="Bulan berikutnya" className={navButton}>
                    <ChevronRight className="size-4" />
                  </button>
                ) : (
                  <span className="size-8" aria-hidden />
                )}
              </div>
              {renderMonth(m.year, m.month)}
            </div>
          ))}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded bg-primary" /> Dipilih
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-destructive" /> Libur nasional
          </span>
          <span>Akhir pekan tidak memotong saldo</span>
        </div>

        {awaitingEnd && limitEnd !== null && balance !== null ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Pilih tanggal selesai — paling jauh <span className="font-medium text-foreground">{formatShort(limitEnd)}</span>{" "}
            (sisa saldo {balance} hari kerja).
          </p>
        ) : awaitingEnd ? (
          <p className="mt-2 text-xs text-muted-foreground">Pilih tanggal selesai.</p>
        ) : !start ? (
          <p className="mt-2 text-xs text-muted-foreground">Pilih tanggal mulai, lalu tanggal selesai.</p>
        ) : null}
      </div>
    </div>
  )
}
