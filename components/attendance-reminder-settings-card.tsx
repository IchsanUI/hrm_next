"use client"

import { useState, useTransition } from "react"
import { BellRing, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { updateAttendanceReminderSettingsAction } from "@/server/actions/attendance"
import {
  ATTENDANCE_REMINDER_GRACE_LIMITS,
  attendanceReminderMessage,
  type AttendanceReminderKind,
} from "@/lib/attendance/attendance-reminder-constants"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

type Values = {
  checkInEnabled: boolean
  checkInGraceMinutes: number
  checkOutEnabled: boolean
  checkOutGraceMinutes: number
}

// Contoh jam shift standar untuk pratinjau pesan (07.30–16.00).
const SAMPLE_SHIFT = { CHECK_IN: 7 * 60 + 30, CHECK_OUT: 16 * 60 }

function clock(minutes: number) {
  return `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}.${String(minutes % 60).padStart(2, "0")}`
}

export function AttendanceReminderSettingsCard({ initial }: { initial: Values }) {
  const [values, setValues] = useState(initial)
  const [isPending, startTransition] = useTransition()
  const dirty = JSON.stringify(values) !== JSON.stringify(initial)

  function save() {
    startTransition(async () => {
      const result = await updateAttendanceReminderSettingsAction(values)
      if (result?.error) toast.error(result.error)
      else toast.success("Pengaturan pengingat absen disimpan.")
    })
  }

  const rows: { kind: AttendanceReminderKind; label: string; anchor: string; enabledKey: keyof Values; graceKey: keyof Values }[] = [
    { kind: "CHECK_IN", label: "Pengingat absen masuk", anchor: "jam masuk", enabledKey: "checkInEnabled", graceKey: "checkInGraceMinutes" },
    { kind: "CHECK_OUT", label: "Pengingat absen pulang", anchor: "jam pulang", enabledKey: "checkOutEnabled", graceKey: "checkOutGraceMinutes" },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="size-4" />
          Pengingat Absen
        </CardTitle>
        <CardDescription>
          Notifikasi pribadi (lonceng & push) ke pegawai yang belum absen masuk, atau sudah absen masuk tapi belum absen
          pulang, sesuai jam kerja shift masing-masing. Tidak dikirim di hari libur, saat pegawai sedang izin/cuti, sudah
          mengajukan Izin Terlambat (pengingat masuk) atau Izin Lembur/Pulang Cepat (pengingat pulang), dan saat data mesin
          absensi belum terbaru. Maksimal sekali per hari untuk tiap jenis.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {rows.map((row) => {
          const enabled = values[row.enabledKey] as boolean
          const grace = values[row.graceKey] as number
          const sample = attendanceReminderMessage(
            row.kind,
            "Budi Santoso",
            clock(SAMPLE_SHIFT[row.kind] + (Number.isFinite(grace) ? grace : 0)),
            new Date(2026, 0, 1, Math.floor((SAMPLE_SHIFT[row.kind] + grace) / 60))
          )
          return (
            <div key={row.kind} className="grid gap-3 rounded-lg border p-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium">{row.label}</p>
                  <p className="text-xs text-muted-foreground">
                    {enabled ? `Dikirim ${grace} menit setelah ${row.anchor} shift pegawai.` : "Sedang mati."}
                  </p>
                </div>
                <Switch
                  checked={enabled}
                  onCheckedChange={(v) => setValues((prev) => ({ ...prev, [row.enabledKey]: v }))}
                  disabled={isPending}
                  aria-label={row.label}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Label htmlFor={row.graceKey} className="text-sm font-normal">
                  Toleransi
                </Label>
                <Input
                  id={row.graceKey}
                  type="number"
                  className="w-24"
                  min={ATTENDANCE_REMINDER_GRACE_LIMITS.min}
                  max={ATTENDANCE_REMINDER_GRACE_LIMITS.max}
                  value={Number.isFinite(grace) ? grace : ""}
                  disabled={!enabled || isPending}
                  onChange={(e) => setValues((prev) => ({ ...prev, [row.graceKey]: e.target.valueAsNumber }))}
                />
                <span className="text-sm text-muted-foreground">menit setelah {row.anchor}</span>
              </div>
              <div className="rounded-md bg-muted/50 p-3 text-xs">
                <p className="mb-1 text-muted-foreground">
                  Contoh pesan (shift {clock(SAMPLE_SHIFT.CHECK_IN)}–{clock(SAMPLE_SHIFT.CHECK_OUT)}):
                </p>
                <p className="font-medium">{sample.title}</p>
                <p className="text-muted-foreground">{sample.message}</p>
              </div>
            </div>
          )
        })}
        <div>
          <Button onClick={save} disabled={!dirty || isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Simpan Pengaturan Pengingat
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
