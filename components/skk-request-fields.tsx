"use client"

import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import {
  SKK_NOTE_MAX,
  SKK_PURPOSE_OTHER_MAX,
  SKK_PURPOSES,
  type HrLetterLanguageValue,
} from "@/lib/hr-letter-labels"

export type SkkRequestValue = {
  language: HrLetterLanguageValue
  purposeKey: string
  purposeOther: string
  note: string
}

export const EMPTY_SKK_REQUEST: SkkRequestValue = { language: "ID", purposeKey: "", purposeOther: "", note: "" }

// Isian pengajuan SKK: bahasa, keperluan, catatan. Dipakai pegawai (Dokumen
// Saya) dan HR (buat SKK langsung).
export function SkkRequestFields({
  value,
  onChange,
  noteLabel = "Catatan untuk HR",
}: {
  value: SkkRequestValue
  onChange: (next: SkkRequestValue) => void
  noteLabel?: string
}) {
  const set = (patch: Partial<SkkRequestValue>) => onChange({ ...value, ...patch })
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label>Bahasa surat</Label>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { v: "ID", title: "Bahasa Indonesia", hint: "Surat Keterangan Kerja" },
              { v: "EN", title: "Bahasa Inggris", hint: "Untuk visa / luar negeri" },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => set({ language: o.v })}
              aria-pressed={value.language === o.v}
              className={cn(
                "rounded-lg border px-3 py-2 text-left transition-colors",
                value.language === o.v ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted/50"
              )}
            >
              <p className="text-sm font-medium">{o.title}</p>
              <p className="text-[11px] text-muted-foreground">{o.hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <Label>Keperluan</Label>
        <div className="flex flex-wrap gap-2">
          {SKK_PURPOSES.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => set({ purposeKey: p.key })}
              aria-pressed={value.purposeKey === p.key}
              className={cn(
                "rounded-full border px-3 py-1 text-sm transition-colors",
                value.purposeKey === p.key ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted/50"
              )}
            >
              {p.id}
            </button>
          ))}
        </div>
        {value.purposeKey === "LAINNYA" ? (
          <div className="grid gap-1">
            <Input
              value={value.purposeOther}
              onChange={(e) => set({ purposeOther: e.target.value })}
              maxLength={SKK_PURPOSE_OTHER_MAX}
              placeholder={value.language === "EN" ? "Tulis dalam bahasa Inggris, mis. Apartment rental" : "Tuliskan keperluan surat"}
              aria-label="Keperluan lainnya"
            />
            {value.language === "EN" ? (
              <p className="text-[11px] text-muted-foreground">Surat berbahasa Inggris: tulis keperluan dalam bahasa Inggris.</p>
            ) : null}
          </div>
        ) : null}
      </div>

      <div className="grid gap-2">
        <Label htmlFor="skk-note">
          {noteLabel} <span className="font-normal text-muted-foreground">(opsional)</span>
        </Label>
        <Textarea
          id="skk-note"
          value={value.note}
          onChange={(e) => set({ note: e.target.value })}
          maxLength={SKK_NOTE_MAX}
          rows={2}
          placeholder="Mis. dibutuhkan paling lambat tanggal 10"
        />
      </div>
    </div>
  )
}
