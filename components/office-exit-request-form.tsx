"use client"

import { useActionState, useEffect, useState } from "react"
import { toast } from "sonner"

import {
  createOfficeExitRequestAction,
  type OfficeExitFormState,
} from "@/server/actions/office-exit"
import { earliestAllowedTime } from "@/lib/planned-time"
import { Button } from "@/components/ui/button"
import { LateSubmissionField } from "@/components/late-submission-field"
import type { LateSubmissionContext } from "@/lib/izin-type-settings-constants"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

const CATEGORY_OPTIONS = [
  { value: "PRIBADI", label: "Urusan Pribadi" },
  { value: "DINAS", label: "Urusan Dinas" },
] as const

export function OfficeExitRequestForm({
  disabledReason,
  late,
}: {
  disabledReason?: string | null
  late?: LateSubmissionContext | null
}) {
  const [state, formAction, isPending] = useActionState<OfficeExitFormState, FormData>(
    createOfficeExitRequestAction,
    undefined
  )

  useEffect(() => {
    if (state?.error) toast.error(state.error)
  }, [state])

  // Jam terendah yang boleh dipilih = jam sekarang (− toleransi); diperbarui tiap
  // 30 detik. Dihitung di browser agar sesuai jam pegawai; server tetap memeriksa.
  const [minTime, setMinTime] = useState("")
  useEffect(() => {
    const tick = () => setMinTime(earliestAllowedTime())
    tick()
    const timer = setInterval(tick, 30_000)
    return () => clearInterval(timer)
  }, [])

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Form Pengajuan Izin Meninggalkan Kantor</CardTitle>
        <CardDescription>
          Isi rencana keluar kantor Anda. Pengajuan akan dikirim ke Kepala
          Departemen untuk disetujui sebelum Anda meninggalkan kantor.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {disabledReason ? (
          <p className="mb-4 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {disabledReason}
          </p>
        ) : null}
        <form action={formAction} className="grid gap-5">
          <fieldset disabled={!!disabledReason} className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="plannedExitTime">Rencana Jam Keluar</Label>
              <Input id="plannedExitTime" name="plannedExitTime" type="time" min={minTime || undefined} required />
              <p className="text-xs text-muted-foreground">Tidak boleh lebih awal dari jam sekarang.</p>
            </div>

            <div className="grid gap-2">
              <Label>Kategori</Label>
              <div className="flex gap-4">
                {CATEGORY_OPTIONS.map((opt) => (
                  <label key={opt.value} className="flex items-center gap-1.5 text-sm">
                    <input
                      type="radio"
                      name="category"
                      value={opt.value}
                      defaultChecked={opt.value === "PRIBADI"}
                      required
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="reason">Penjelasan Keluar</Label>
            <Textarea
              id="reason"
              name="reason"
              placeholder="Jelaskan keperluan Anda meninggalkan kantor"
              required
            />
          </div>

          <LateSubmissionField late={late} />

          {state?.error ? (
            <p className="text-destructive text-sm">{state.error}</p>
          ) : null}
          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">Pengajuan diproses sesuai alur persetujuan yang berlaku.</p>
              <Button className="shrink-0" type="submit" disabled={isPending || !!disabledReason}>
                {isPending ? "Mengirim..." : "Ajukan Izin Meninggalkan Kantor"}
              </Button>
          </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
