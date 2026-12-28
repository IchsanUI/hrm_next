"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { Info } from "lucide-react"

import { setPriorLeaveHistoryAction, toggleSpecialLeaveExceptionAction } from "@/server/actions/employees"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

// Penanda "sudah pernah diambil sebelum HRIS" (migrasi sistem lama) — isi
// tahun lalu Simpan; kosongkan lalu Simpan untuk menghapus penanda.
function PriorYearField({
  employeeId,
  type,
  label,
  initialYear,
}: {
  employeeId: number
  type: "HAJI" | "UMROH"
  label: string
  initialYear: number | null
}) {
  const [isPending, startTransition] = useTransition()
  const [value, setValue] = useState(initialYear?.toString() ?? "")
  const [saved, setSaved] = useState(initialYear)
  const parsed = value.trim() === "" ? null : Number(value)
  const dirty = parsed !== saved

  function handleSave() {
    if (parsed !== null && !Number.isInteger(parsed)) {
      toast.error("Tahun tidak valid.")
      return
    }
    startTransition(async () => {
      const res = await setPriorLeaveHistoryAction(employeeId, {
        kind: type,
        year: parsed,
      })
      if (res.error) {
        toast.error(res.error)
        return
      }
      setSaved(parsed)
      toast.success(
        parsed === null ? `Penanda ${label} sebelum HRIS dihapus.` : `${label} sebelum HRIS dicatat (tahun ${parsed}).`,
      )
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t pt-2">
      <label htmlFor={`prior-${type}`} className="text-xs text-muted-foreground">
        Sudah diambil sebelum HRIS, tahun:
      </label>
      <Input
        id={`prior-${type}`}
        type="number"
        inputMode="numeric"
        placeholder="mis. 2018"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="h-8 w-28"
      />
      <Button size="sm" variant="outline" disabled={isPending || !dirty} onClick={handleSave}>
        {isPending ? "Menyimpan..." : "Simpan"}
      </Button>
    </div>
  )
}

function ExceptionRow({
  employeeId,
  type,
  label,
  used,
  priorYear,
  exceptionEnabled,
}: {
  employeeId: number
  type: "HAJI" | "UMROH"
  label: string
  used: boolean
  priorYear: number | null
  exceptionEnabled: boolean
}) {
  const [isPending, startTransition] = useTransition()
  const [enabled, setEnabled] = useState(exceptionEnabled)

  function handleToggle() {
    const next = !enabled
    startTransition(async () => {
      try {
        await toggleSpecialLeaveExceptionAction(employeeId, type, next)
        setEnabled(next)
        toast.success(
          next
            ? `Pengecualian ${label} diaktifkan — pegawai bisa mengajukan lagi 1x.`
            : `Pengecualian ${label} dinonaktifkan.`,
        )
      } catch {
        toast.error("Gagal mengubah izin pengecualian.")
      }
    })
  }

  const statusText = used
    ? "Sudah pernah diambil di HRIS (APPROVED)"
    : priorYear !== null
      ? `Sudah pernah diambil sebelum HRIS (tahun ${priorYear})`
      : "Belum pernah diambil"

  return (
    <div className="grid gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="text-xs text-muted-foreground">{statusText}</p>
        </div>
        <div className="flex items-center gap-2">
          {enabled ? <Badge>Pengecualian Aktif</Badge> : null}
          <Button variant={enabled ? "default" : "outline"} size="sm" disabled={isPending} onClick={handleToggle}>
            {enabled ? "Nonaktifkan" : "Buka Pengecualian"}
          </Button>
        </div>
      </div>
      <PriorYearField employeeId={employeeId} type={type} label={label} initialYear={priorYear} />
    </div>
  )
}

export function SpecialLeaveExceptionCard({
  employeeId,
  usedHaji,
  usedUmroh,
  priorHajiYear,
  priorUmrohYear,
  exceptionHaji,
  exceptionUmroh,
}: {
  employeeId: number
  usedHaji: boolean
  usedUmroh: boolean
  priorHajiYear: number | null
  priorUmrohYear: number | null
  exceptionHaji: boolean
  exceptionUmroh: boolean
}) {
  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle>Cuti Khusus Haji/Umroh</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 pt-4">
        <p className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
          <Info className="mt-0.5 size-3.5 shrink-0 text-amber-500" />
          Pasal 41: masing-masing jenis cuma boleh diambil 1x seumur bekerja. Kalau pegawai ini perlu mengajukan lagi
          (mis. kasus khusus), aktifkan pengecualian di bawah — otomatis nonaktif lagi setelah dipakai untuk satu
          pengajuan baru. Pegawai yang sudah haji/umroh SEBELUM memakai HRIS: isi tahunnya agar jatahnya terhitung sudah
          terpakai.
        </p>
        <ExceptionRow
          employeeId={employeeId}
          type="HAJI"
          label="Cuti Khusus Haji"
          used={usedHaji}
          priorYear={priorHajiYear}
          exceptionEnabled={exceptionHaji}
        />
        <ExceptionRow
          employeeId={employeeId}
          type="UMROH"
          label="Cuti Khusus Umroh"
          used={usedUmroh}
          priorYear={priorUmrohYear}
          exceptionEnabled={exceptionUmroh}
        />
      </CardContent>
    </Card>
  )
}
