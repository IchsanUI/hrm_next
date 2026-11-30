"use client"

import { useActionState, useEffect } from "react"
import { toast } from "sonner"

import {
  createEarlyLeaveRequestAction,
  type EarlyLeaveFormState,
} from "@/server/actions/early-leave"
import { Button } from "@/components/ui/button"
import { LateSubmissionField } from "@/components/late-submission-field"
import type { LateSubmissionContext } from "@/lib/izin-type-settings-constants"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

export function EarlyLeaveRequestForm({
  disabledReason,
  late,
}: {
  disabledReason?: string | null
  late?: LateSubmissionContext | null
}) {
  const [state, formAction, isPending] = useActionState<EarlyLeaveFormState, FormData>(
    createEarlyLeaveRequestAction,
    undefined
  )

  useEffect(() => {
    if (state?.error) toast.error(state.error)
  }, [state])

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Form Pengajuan Izin Pulang Cepat</CardTitle>
        <CardDescription>
          Isi rencana pulang cepat Anda. Pengajuan akan mengikuti alur approval
          yang sudah diatur di menu Alur Approval.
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
            <Label htmlFor="plannedLeaveTime">Rencana Pulang Cepat Jam Berapa</Label>
            <Input id="plannedLeaveTime" name="plannedLeaveTime" type="time" required />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="detail">Detail Keperluan</Label>
            <Textarea
              id="detail"
              name="detail"
              placeholder="Jelaskan keperluan Anda pulang cepat"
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
                {isPending ? "Mengirim..." : "Ajukan Izin Pulang Cepat"}
              </Button>
          </div>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  )
}
