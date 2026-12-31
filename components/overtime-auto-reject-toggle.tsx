"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import type { OvertimeAutoRejectMode } from "@prisma/client"

import { setOvertimeAutoRejectEnabledAction, setOvertimeAutoRejectModeAction } from "@/server/actions/izin-settings"
import { OVERTIME_AUTO_REJECT_MODE_HINT, OVERTIME_AUTO_REJECT_MODE_LABEL } from "@/lib/overtime-auto-reject-mode"
import { cn } from "@/lib/utils"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"

const MODES: OvertimeAutoRejectMode[] = ["WITHIN_24_HOURS", "END_OF_DAY"]

export function OvertimeAutoRejectToggle({
  enabled: initialEnabled,
  mode: initialMode,
  canManage,
}: {
  enabled: boolean
  mode: OvertimeAutoRejectMode
  // false untuk HR_ADMIN yang bisa buka halaman Pengaturan Izin (akses
  // "approval.pengaturan") tapi TIDAK boleh ubah pengaturan ini — cuma
  // SUPER_ADMIN (lihat server/actions/izin-settings.ts). Tetap ditampilkan
  // (transparan statusnya), cuma disabled.
  canManage: boolean
}) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [mode, setMode] = useState(initialMode)
  const [isPending, startTransition] = useTransition()

  function handleToggle(next: boolean) {
    setEnabled(next) // optimis — dibalik lagi kalau server action gagal
    startTransition(async () => {
      const result = await setOvertimeAutoRejectEnabledAction(next)
      if (result?.error) {
        setEnabled(!next)
        toast.error(result.error)
      } else {
        toast.success(next ? "Auto-reject Izin Lembur diaktifkan." : "Auto-reject Izin Lembur dinonaktifkan.")
      }
    })
  }

  function handleMode(next: OvertimeAutoRejectMode) {
    if (next === mode) return
    const previous = mode
    setMode(next)
    startTransition(async () => {
      const result = await setOvertimeAutoRejectModeAction(next)
      if (result?.error) {
        setMode(previous)
        toast.error(result.error)
      } else {
        toast.success(`Batas waktu auto-reject: ${OVERTIME_AUTO_REJECT_MODE_LABEL[next]}.`)
      }
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Auto-Reject Izin Lembur</CardTitle>
        <CardDescription>
          Kalau aktif, pengajuan Izin Lembur yang belum diproses Atasan Langsung sampai batas waktu yang dipilih di
          bawah otomatis ditolak sistem (lewat cron eksternal yang memanggil{" "}
          <code className="text-foreground">/api/cron/reject-expired-overtime</code>). Cuma step approval PERTAMA
          yang punya batas waktu ini — begitu Atasan Langsung sudah memproses, pengajuan aman apa pun lamanya step
          berikutnya. Hanya Super Admin yang bisa mengubah ini karena efeknya ke seluruh organisasi.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
          <div>
            <p className="text-sm font-medium">Auto-Reject Izin Lembur</p>
            <p className="text-xs text-muted-foreground">
              {enabled
                ? "Sedang aktif — cron tetap perlu dijadwalkan terpisah di server (lihat dokumentasi deployment)."
                : "Sedang mati — pengajuan lembur yang didiamkan Atasan Langsung akan menggantung Menunggu Approval sampai diproses manual."}
            </p>
          </div>
          <Switch checked={enabled} onCheckedChange={handleToggle} disabled={isPending || !canManage} />
        </div>

        <div className={cn("grid gap-2 rounded-lg border p-3", !enabled && "opacity-60")}>
          <p className="text-sm font-medium">Batas Waktu</p>
          <div role="radiogroup" aria-label="Batas waktu auto-reject" className="grid gap-2 sm:grid-cols-2">
            {MODES.map((m) => {
              const selected = m === mode
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={isPending || !canManage || !enabled}
                  onClick={() => handleMode(m)}
                  className={cn(
                    "flex items-start gap-2.5 rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed",
                    selected ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                  )}
                >
                  <span
                    className={cn(
                      "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border",
                      selected ? "border-primary" : "border-muted-foreground/40"
                    )}
                  >
                    {selected ? <span className="size-2 rounded-full bg-primary" /> : null}
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{OVERTIME_AUTO_REJECT_MODE_LABEL[m]}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {OVERTIME_AUTO_REJECT_MODE_HINT[m]}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
