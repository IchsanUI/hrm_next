"use client"

import { useState, useTransition } from "react"
import { Megaphone } from "lucide-react"
import { toast } from "sonner"

import { saveHolidayAnnouncementSettingsAction } from "@/server/actions/national-holidays"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Label } from "@/components/ui/label"

type Config = { enabled: boolean; daysBefore: number; sendHour: number; pinned: boolean }

const DAYS_BEFORE_OPTIONS = [
  { value: 0, label: "Pada hari libur (Hari H)" },
  { value: 1, label: "1 hari sebelumnya (H-1)" },
  { value: 2, label: "2 hari sebelumnya (H-2)" },
  { value: 3, label: "3 hari sebelumnya (H-3)" },
  { value: 7, label: "1 minggu sebelumnya (H-7)" },
]

const selectClass = "h-9 rounded-lg border border-input bg-transparent px-2.5 text-sm dark:bg-input/30"

// Pengaturan Pengumuman Hari Libur — saklar on/off + kapan dikirim. Pesan
// per tanggal diisi di form Hari Libur (atau kolom template Excel).
export function HolidayAnnouncementSettingsCard({ initial }: { initial: Config }) {
  const [config, setConfig] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [isPending, startTransition] = useTransition()
  const dirty = JSON.stringify(config) !== JSON.stringify(saved)

  function save(next: Config) {
    startTransition(async () => {
      const res = await saveHolidayAnnouncementSettingsAction(next)
      if (res?.error) {
        toast.error(res.error)
        return
      }
      setSaved(next)
      toast.success(next.enabled ? "Pengumuman Hari Libur aktif." : "Pengumuman Hari Libur dinonaktifkan.")
    })
  }

  return (
    <Card className="mb-6">
      <CardContent className="grid gap-4 py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Megaphone className="size-4.5" />
            </span>
            <div>
              <p className="text-sm font-semibold">Pengumuman Hari Libur Otomatis</p>
              <p className="text-xs text-muted-foreground">
                Tanggal libur yang memiliki <b>Pesan Pengumuman</b> dikirim otomatis ke semua pegawai sebagai
                Pengumuman (lonceng, notifikasi push, dan menu Pengumuman). Tanggal tanpa pesan tidak dikirim.
              </p>
            </div>
          </div>
          <Switch
            aria-label="Aktifkan Pengumuman Hari Libur"
            checked={config.enabled}
            disabled={isPending}
            onCheckedChange={(checked) => {
              const next = { ...config, enabled: checked }
              setConfig(next)
              save(next)
            }}
          />
        </div>

        {config.enabled ? (
          <div className="flex flex-wrap items-end gap-3 border-t pt-3">
            <div className="grid gap-1">
              <Label htmlFor="holiday-days-before" className="text-xs">
                Kirim
              </Label>
              <select
                id="holiday-days-before"
                className={selectClass}
                value={config.daysBefore}
                onChange={(e) => setConfig({ ...config, daysBefore: Number(e.target.value) })}
              >
                {DAYS_BEFORE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor="holiday-send-hour" className="text-xs">
                Pukul
              </Label>
              <select
                id="holiday-send-hour"
                className={selectClass}
                value={config.sendHour}
                onChange={(e) => setConfig({ ...config, sendHour: Number(e.target.value) })}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}.00
                  </option>
                ))}
              </select>
            </div>
            <label className="flex h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={config.pinned}
                onChange={(e) => setConfig({ ...config, pinned: e.target.checked })}
              />
              Sematkan di dashboard pegawai
            </label>
            <Button size="sm" className="h-9" disabled={!dirty || isPending} onClick={() => save(config)}>
              {isPending ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
