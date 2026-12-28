"use client"

import { useState, useTransition } from "react"
import { toast } from "sonner"
import { CalendarClock, Download, Eye, FileBadge, FilePlus2, Hash, PenLine, XCircle } from "lucide-react"

import { cancelSkkRequestAction, rejectSkkBySignerAction, requestSkkAction, signSkkAction } from "@/server/actions/hr-letter"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { EMPTY_SKK_REQUEST, SkkRequestFields, type SkkRequestValue } from "@/components/skk-request-fields"
import { formatDate, HrLetterStatusPill, pdfHref, ReasonDialog } from "@/components/hr-letter-manager"
import type { HrLetterLanguageValue, HrLetterStatusValue } from "@/lib/hr-letter-labels"

export type MyLetterRow = {
  publicId: string
  status: HrLetterStatusValue
  language: HrLetterLanguageValue
  purposeText: string
  letterNumber: string | null
  createdAt: string
  issuedAt: string | null
  validUntil: string | null
  rejectReason: string | null
  cancelReason: string | null
  createdByHr: boolean
}

export type SignRow = {
  publicId: string
  employeeName: string
  employeeNumber: string
  position: string
  purposeText: string
  language: HrLetterLanguageValue
  processedAt: string
}

function todayIso() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)
}

export function MyDocuments({ rows, signRows }: { rows: MyLetterRow[]; signRows: SignRow[] }) {
  const [requesting, setRequesting] = useState(false)
  const [rejecting, setRejecting] = useState<SignRow | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const today = todayIso()

  function run(id: string, action: () => Promise<{ ok: true; message: string } | { ok: false; error: string }>) {
    setPendingId(id)
    startTransition(async () => {
      const res = await action()
      setPendingId(null)
      if (res.ok) toast.success(res.message)
      else toast.error(res.error)
    })
  }

  return (
    <div className="grid gap-4">
      {signRows.length > 0 ? (
        <section className="rounded-xl border border-sky-500/30 bg-card shadow-sm">
          <h2 className="flex items-center gap-2 border-b px-5 py-3 text-sm font-semibold">
            <PenLine className="size-4 text-primary" />
            Menunggu Tanda Tangan Anda
            <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs text-sky-700 dark:text-sky-300">{signRows.length}</span>
          </h2>
          <ul className="divide-y">
            {signRows.map((r) => (
              <li key={r.publicId} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-medium">Surat Keterangan Kerja · {r.employeeName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.employeeNumber} · {r.position} · {r.purposeText} · {r.language === "EN" ? "Bahasa Inggris" : "Bahasa Indonesia"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="ghost" nativeButton={false} render={<a href={pdfHref(r.publicId)} target="_blank" rel="noreferrer" />}>
                    <Eye className="size-3.5" />
                    Pratinjau
                  </Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setRejecting(r)}>
                    <XCircle className="size-3.5" />
                    Tolak
                  </Button>
                  <Button size="sm" disabled={pendingId === r.publicId} onClick={() => run(r.publicId, () => signSkkAction(r.publicId))}>
                    <PenLine className="size-3.5" />
                    {pendingId === r.publicId ? "Memproses…" : "Setujui & Tandatangani"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-xl border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <h2 className="text-sm font-semibold">Surat Saya</h2>
          <Button size="sm" onClick={() => setRequesting(true)}>
            <FilePlus2 className="size-4" />
            Ajukan SKK
          </Button>
        </div>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center px-5 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
              <FileBadge className="size-6" />
            </span>
            <p className="mt-3 font-medium">Belum ada surat</p>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Butuh surat keterangan masih bekerja untuk KPR, visa, atau beasiswa? Ajukan di sini, HR akan memprosesnya.
            </p>
          </div>
        ) : (
          <ul className="divide-y">
            {rows.map((r) => {
              const expired = r.status === "TERBIT" && !!r.validUntil && r.validUntil < today
              return (
                <li key={r.publicId} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
                  <div className="flex min-w-0 gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileBadge className="size-5" />
                    </span>
                    <div className="grid min-w-0 gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium">{r.language === "EN" ? "Certificate of Employment" : "Surat Keterangan Kerja"}</p>
                        <HrLetterStatusPill status={r.status} />
                        {expired ? (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Masa berlaku habis</span>
                        ) : null}
                      </div>
                      <p className="text-sm text-muted-foreground">Keperluan: {r.purposeText}</p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        {r.letterNumber ? (
                          <span className="flex items-center gap-1">
                            <Hash className="size-3" />
                            <span className="font-mono">{r.letterNumber}</span>
                          </span>
                        ) : null}
                        <span className="flex items-center gap-1">
                          <CalendarClock className="size-3" />
                          {r.issuedAt
                            ? `Terbit ${formatDate(r.issuedAt)}${r.validUntil ? ` · berlaku s.d. ${formatDate(r.validUntil)}` : ""}`
                            : `${r.createdByHr ? "Dibuat HR" : "Diajukan"} ${formatDate(r.createdAt, true)}`}
                        </span>
                      </div>
                      {r.status === "DITOLAK" && r.rejectReason ? (
                        <p className="text-xs text-destructive">Alasan: {r.rejectReason}</p>
                      ) : null}
                      {r.status === "DIBATALKAN" && r.cancelReason ? (
                        <p className="text-xs text-muted-foreground">Keterangan: {r.cancelReason}</p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    {r.status === "TERBIT" ? (
                      <>
                        <Button size="sm" variant="outline" nativeButton={false} render={<a href={pdfHref(r.publicId)} target="_blank" rel="noreferrer" />}>
                          <Eye className="size-3.5" />
                          Lihat
                        </Button>
                        <Button size="sm" nativeButton={false} render={<a href={pdfHref(r.publicId, { download: true })} />}>
                          <Download className="size-3.5" />
                          Unduh
                        </Button>
                      </>
                    ) : null}
                    {r.status === "MENUNGGU" ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        disabled={pendingId === r.publicId}
                        onClick={() => run(r.publicId, () => cancelSkkRequestAction(r.publicId))}
                      >
                        Batalkan
                      </Button>
                    ) : null}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {requesting ? <RequestDialog onClose={() => setRequesting(false)} /> : null}
      {rejecting ? (
        <ReasonDialog
          title="Tolak Surat Keterangan Kerja"
          description={`SKK untuk ${rejecting.employeeName} tidak akan terbit. Alasan dikirim ke pegawai dan HR.`}
          confirmLabel="Tolak"
          onSubmit={(reason) => rejectSkkBySignerAction(rejecting.publicId, reason)}
          onClose={() => setRejecting(null)}
        />
      ) : null}
    </div>
  )
}

function RequestDialog({ onClose }: { onClose: () => void }) {
  const [value, setValue] = useState<SkkRequestValue>(EMPTY_SKK_REQUEST)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function submit() {
    setError(null)
    if (!value.purposeKey) return setError("Pilih keperluan surat.")
    startTransition(async () => {
      const res = await requestSkkAction(value)
      if (!res.ok) return setError(res.error)
      toast.success(res.message)
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Ajukan Surat Keterangan Kerja</DialogTitle>
          <DialogDescription>
            Data di surat (nama, NIP, jabatan, bagian, masa kerja) diambil otomatis dari data kepegawaian Anda.
          </DialogDescription>
        </DialogHeader>
        <SkkRequestFields value={value} onChange={setValue} />
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <Button onClick={submit} disabled={isPending}>
            {isPending ? "Mengirim…" : "Kirim Pengajuan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
