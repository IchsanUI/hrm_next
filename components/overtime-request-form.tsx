"use client"

import { useActionState, useEffect } from "react"
import { toast } from "sonner"

import { createOvertimeRequestAction, type OvertimeFormState } from "@/server/actions/overtime"
import { Button } from "@/components/ui/button"
import { LateSubmissionField } from "@/components/late-submission-field"
import type { LateSubmissionContext } from "@/lib/izin-type-settings-constants"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { LocationRequiredField, useRequiredLocation } from "@/components/location-required-field"

function todayDateInputValue() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function tomorrowDateInputValue() {
  const next = new Date()
  next.setDate(next.getDate() + 1)
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}-${String(next.getDate()).padStart(2, "0")}`
}

export function OvertimeRequestForm({
  disabledReason,
  late,
}: {
  disabledReason?: string | null
  late?: LateSubmissionContext | null
}) {
  const minDate = late?.mode === "TANGGAL_BESOK" ? tomorrowDateInputValue() : todayDateInputValue()
  const [state, formAction, isPending] = useActionState<OvertimeFormState, FormData>(
    createOvertimeRequestAction,
    undefined
  )
  const { location, retryLocation } = useRequiredLocation()

  useEffect(() => {
    if (state?.error) toast.error(state.error)
  }, [state])

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Form Pengajuan Izin Lembur</CardTitle>
        <CardDescription>
          Isi rencana lembur Anda. Pengajuan akan dikirim ke atasan langsung
          untuk disetujui sebelum lembur dilaksanakan.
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
          <div className="grid gap-2">
            <Label htmlFor="date">Tanggal Lembur</Label>
            <Input id="date" name="date" type="date" min={minDate} required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="task">Tugas Lembur</Label>
            <Textarea
              id="task"
              name="task"
              placeholder="Jelaskan pekerjaan yang akan dikerjakan saat lembur"
              required
            />
          </div>

          <LocationRequiredField location={location} onRetry={retryLocation} />

          <LateSubmissionField late={late} />

          {state?.error ? (
            <p className="text-destructive text-sm">{state.error}</p>
          ) : null}
          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">Pengajuan diproses sesuai alur persetujuan yang berlaku.</p>
              <Button className="shrink-0"
                type="submit"
                disabled={isPending || !!disabledReason || location.status !== "granted"}
              >
                {isPending ? "Mengirim..." : "Ajukan Izin Lembur"}
              </Button>
          </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
