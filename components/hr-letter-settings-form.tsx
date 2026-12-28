"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { AlertTriangle, CheckCircle2 } from "lucide-react"

import { saveHrLetterSettingsAction, type HrLetterSettingsInput } from "@/server/actions/hr-letter"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { buildHrLetterNumber, HR_LETTER_APPROVAL_MODE_LABEL, type HrLetterApprovalModeValue } from "@/lib/hr-letter-labels"

type EmployeeOption = { value: string; label: string; position: string; hasSignature: boolean }

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-b px-5 py-5 last:border-b-0 md:grid-cols-[16rem_minmax(0,1fr)] md:gap-8">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="grid gap-4">{children}</div>
    </section>
  )
}

export function HrLetterSettingsForm({ defaults, employees }: { defaults: HrLetterSettingsInput; employees: EmployeeOption[] }) {
  const [v, setV] = useState(defaults)
  const [isPending, startTransition] = useTransition()
  const set = (patch: Partial<HrLetterSettingsInput>) => setV((prev) => ({ ...prev, ...patch }))
  const signer = employees.find((e) => e.value === v.signerEmployeePublicId)
  const preview = v.numberFormat.includes("{nomor}") ? buildHrLetterNumber(v.numberFormat, 1, new Date()) : null

  function save() {
    startTransition(async () => {
      const res = await saveHrLetterSettingsAction(v)
      if (res.ok) toast.success(res.message)
      else toast.error(res.error)
    })
  }

  return (
    <div className="rounded-xl border bg-card shadow-sm">
      <div className="border-b px-5 py-3">
        <h2 className="font-semibold">Surat Keterangan Kerja</h2>
      </div>

      <Section title="Penandatangan" description="Nama diambil dari data pegawai. Tanda tangan memakai TTD yang diunggah di data pegawai tersebut.">
        <div className="grid gap-2">
          <Label>Pegawai penandatangan</Label>
          <Select
            value={v.signerEmployeePublicId}
            onValueChange={(x) => set({ signerEmployeePublicId: String(x ?? "") })}
            items={employees.map((e) => ({ value: e.value, label: e.label }))}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Pilih penandatangan" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.label} · {e.position}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {signer ? (
            signer.hasSignature ? (
              <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="size-3.5" />
                Tanda tangan tersedia di data pegawai.
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                <AlertTriangle className="size-3.5" />
                Belum ada tanda tangan. Surat tercetak dengan keterangan &quot;Ditandatangani secara elektronik&quot;.
              </p>
            )
          ) : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="signerTitle">Jabatan di surat</Label>
            <Input id="signerTitle" value={v.signerTitle} onChange={(e) => set({ signerTitle: e.target.value })} maxLength={150} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="signerTitleEn">Jabatan (bahasa Inggris)</Label>
            <Input id="signerTitleEn" value={v.signerTitleEn} onChange={(e) => set({ signerTitleEn: e.target.value })} maxLength={150} />
          </div>
        </div>
      </Section>

      <Section title="Alur persetujuan" description="Berlaku untuk pengajuan pegawai maupun surat yang dibuat langsung oleh HR.">
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(HR_LETTER_APPROVAL_MODE_LABEL) as HrLetterApprovalModeValue[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => set({ approvalMode: mode })}
              aria-pressed={v.approvalMode === mode}
              className={cn(
                "rounded-lg border px-3.5 py-3 text-left transition-colors",
                v.approvalMode === mode ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
              )}
            >
              <p className="text-sm font-medium">{HR_LETTER_APPROVAL_MODE_LABEL[mode].title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{HR_LETTER_APPROVAL_MODE_LABEL[mode].description}</p>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Nomor & masa berlaku" description="Nomor berurut per tahun dan tidak pernah dipakai ulang, termasuk untuk surat yang dibatalkan.">
        <div className="grid gap-2">
          <Label htmlFor="numberFormat">Format nomor</Label>
          <Input id="numberFormat" value={v.numberFormat} onChange={(e) => set({ numberFormat: e.target.value })} maxLength={100} className="font-mono" />
          <p className="text-xs text-muted-foreground">
            Kode: <code>{"{nomor}"}</code> urutan 3 digit, <code>{"{bulan_romawi}"}</code>, <code>{"{bulan}"}</code>, <code>{"{tahun}"}</code>.
            {preview ? (
              <>
                {" "}
                Contoh: <span className="font-mono text-foreground">{preview}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="grid max-w-48 gap-2">
          <Label htmlFor="validityMonths">Masa berlaku (bulan)</Label>
          <Input
            id="validityMonths"
            type="number"
            min={1}
            max={12}
            value={v.validityMonths}
            onChange={(e) => set({ validityMonths: Number(e.target.value) })}
          />
        </div>
      </Section>

      <div className="flex justify-end rounded-b-xl border-t bg-muted/40 px-5 py-3">
        <Button onClick={save} disabled={isPending}>
          {isPending ? "Menyimpan…" : "Simpan Pengaturan"}
        </Button>
      </div>
    </div>
  )
}
