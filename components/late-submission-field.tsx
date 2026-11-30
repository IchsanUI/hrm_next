import { AlertTriangle } from "lucide-react"

import type { LateSubmissionContext } from "@/lib/izin-type-settings-constants"
import { LATE_REASON_MIN_LENGTH } from "@/lib/izin-type-settings-constants"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

// Ditampilkan di form pengajuan ketika batas jam harian SUDAH lewat tapi jenis
// izinnya tidak dikunci (Pengaturan Izin → "Setelah batas jam").
//  - TANDAI_TERLAMBAT: pengajuan tetap diterima, ditandai terlambat, wajib alasan.
//  - TANGGAL_BESOK: hanya peringatan; form membatasi tanggal mulai ke besok.
export function LateSubmissionField({ late }: { late?: LateSubmissionContext | null }) {
  if (!late) return null
  return (
    <div className="grid gap-3 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
      <p className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        {late.mode === "TANDAI_TERLAMBAT" ? (
          <span>
            Batas pengajuan hari ini sudah lewat pukul <strong>{late.cutoffTime}</strong>. Pengajuan tetap bisa
            dikirim, tetapi ditandai <strong>Diajukan Terlambat</strong> dan atasan akan melihat alasan Anda.
          </span>
        ) : (
          <span>
            Batas pengajuan hari ini sudah lewat pukul <strong>{late.cutoffTime}</strong>. Pilih tanggal mulai{" "}
            <strong>besok atau setelahnya</strong>.
          </span>
        )}
      </p>
      {late.mode === "TANDAI_TERLAMBAT" ? (
        <div className="grid gap-2">
          <Label htmlFor="lateReason">Alasan terlambat mengajukan</Label>
          <Textarea
            id="lateReason"
            name="lateReason"
            required
            minLength={LATE_REASON_MIN_LENGTH}
            maxLength={1000}
            rows={2}
            placeholder="Mis. baru mendapat kabar sore hari / sedang di perjalanan dinas"
            className="bg-background text-foreground"
          />
        </div>
      ) : null}
    </div>
  )
}
