"use client"

import { useMemo, useState, useTransition } from "react"
import { toast } from "sonner"
import { Ban, CheckCircle2, Download, Eye, FilePlus2, Search, Send, XCircle } from "lucide-react"

import {
  createSkkForEmployeeAction,
  processSkkAction,
  rejectSkkAction,
  revokeSkkAction,
} from "@/server/actions/hr-letter"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { EMPTY_SKK_REQUEST, SkkRequestFields, type SkkRequestValue } from "@/components/skk-request-fields"
import { cn } from "@/lib/utils"
import {
  HR_LETTER_REASON_MAX,
  HR_LETTER_STATUS_LABEL,
  HR_LETTER_STATUS_TONE,
  type HrLetterApprovalModeValue,
  type HrLetterLanguageValue,
  type HrLetterStatusValue,
} from "@/lib/hr-letter-labels"

export type HrLetterRow = {
  publicId: string
  status: HrLetterStatusValue
  language: HrLetterLanguageValue
  purposeText: string
  note: string | null
  employeeName: string
  employeeNumber: string
  position: string
  department: string
  letterNumber: string | null
  createdAt: string
  issuedAt: string | null
  validUntil: string | null
  createdByHr: boolean
  rejectReason: string | null
  cancelReason: string | null
  signerName: string | null
}

type Option = { value: string; label: string }

const FILTERS: { key: string; label: string; match: (s: HrLetterStatusValue) => boolean }[] = [
  { key: "aktif", label: "Perlu Tindakan", match: (s) => s === "MENUNGGU" || s === "MENUNGGU_TTD" },
  { key: "terbit", label: "Terbit", match: (s) => s === "TERBIT" },
  { key: "selesai", label: "Ditolak/Dibatalkan", match: (s) => s === "DITOLAK" || s === "DIBATALKAN" },
  { key: "semua", label: "Semua", match: () => true },
]

export function formatDate(iso: string, withTime = false) {
  return new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: iso.length === 10 ? "UTC" : "Asia/Jakarta",
  })
}

export function HrLetterStatusPill({ status }: { status: HrLetterStatusValue }) {
  return (
    <span className={cn("inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", HR_LETTER_STATUS_TONE[status])}>
      {HR_LETTER_STATUS_LABEL[status]}
    </span>
  )
}

export function pdfHref(publicId: string, opts: { download?: boolean; salary?: number } = {}) {
  const q = new URLSearchParams()
  if (opts.download) q.set("unduh", "1")
  if (opts.salary) q.set("penghasilan", String(opts.salary))
  const s = q.toString()
  return `/api/dokumen-hr/${publicId}/pdf${s ? `?${s}` : ""}`
}

export function HrLetterManager({
  rows,
  employees,
  approvalMode,
  signerName,
  highlight,
}: {
  rows: HrLetterRow[]
  employees: Option[]
  approvalMode: HrLetterApprovalModeValue
  signerName: string | null
  highlight: string | null
}) {
  const [filter, setFilter] = useState(() => {
    const h = rows.find((r) => r.publicId === highlight)
    return h && !FILTERS[0].match(h.status) ? "semua" : "aktif"
  })
  const [query, setQuery] = useState("")
  const [creating, setCreating] = useState(false)
  const [reasonFor, setReasonFor] = useState<{ row: HrLetterRow; kind: "reject" | "revoke" } | null>(null)
  const [downloadFor, setDownloadFor] = useState<HrLetterRow | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.key, rows.filter((r) => f.match(r.status)).length])), [rows])
  const q = query.trim().toLowerCase()
  const visible = rows.filter(
    (r) =>
      FILTERS.find((f) => f.key === filter)!.match(r.status) &&
      (!q ||
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeNumber.toLowerCase().includes(q) ||
        (r.letterNumber ?? "").toLowerCase().includes(q) ||
        r.purposeText.toLowerCase().includes(q))
  )

  function process(row: HrLetterRow) {
    setPendingId(row.publicId)
    startTransition(async () => {
      const res = await processSkkAction(row.publicId)
      setPendingId(null)
      if (res.ok) toast.success(res.message)
      else toast.error(res.error)
    })
  }

  const processLabel = approvalMode === "HR_ONLY" ? "Terbitkan" : "Setujui & Teruskan"

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-md px-3 py-1 text-sm font-medium transition-colors",
                filter === f.key ? "bg-background shadow-xs" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {f.label}
              <span className="ml-1.5 text-xs text-muted-foreground tabular-nums">{counts[f.key]}</span>
            </button>
          ))}
        </div>
        <div className="flex flex-1 flex-wrap items-center justify-end gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama, NIP, nomor…" className="pl-8" />
          </div>
          <Button onClick={() => setCreating(true)}>
            <FilePlus2 className="size-4" />
            Buat SKK
          </Button>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="font-medium">Tidak ada surat</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {filter === "aktif" ? "Semua pengajuan sudah diproses." : "Belum ada surat pada kategori ini."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">Pegawai</th>
                <th className="px-4 py-2.5 font-medium">Keperluan</th>
                <th className="px-4 py-2.5 font-medium">Nomor & Tanggal</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {visible.map((r) => {
                const busy = pendingId === r.publicId
                return (
                  <tr key={r.publicId} className={cn("align-top hover:bg-muted/30", highlight === r.publicId && "bg-primary/5")}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.employeeName}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.employeeNumber} · {r.position}
                      </p>
                    </td>
                    <td className="max-w-64 px-4 py-3">
                      <p>{r.purposeText}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.language === "EN" ? "Bahasa Inggris" : "Bahasa Indonesia"}
                        {r.createdByHr ? " · dibuat HR" : ""}
                      </p>
                      {r.note ? <p className="mt-1 text-xs text-muted-foreground italic">&ldquo;{r.note}&rdquo;</p> : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {r.letterNumber ? <p className="font-mono text-xs">{r.letterNumber}</p> : null}
                      <p className="text-xs text-muted-foreground">
                        {r.issuedAt ? `Terbit ${formatDate(r.issuedAt)}` : `Diajukan ${formatDate(r.createdAt, true)}`}
                      </p>
                      {r.validUntil && r.status === "TERBIT" ? (
                        <p className="text-xs text-muted-foreground">Berlaku s.d. {formatDate(r.validUntil)}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <HrLetterStatusPill status={r.status} />
                      {r.status === "MENUNGGU_TTD" && r.signerName ? (
                        <p className="mt-1 text-xs text-muted-foreground">oleh {r.signerName}</p>
                      ) : null}
                      {r.status === "DITOLAK" && r.rejectReason ? (
                        <p className="mt-1 max-w-48 text-xs text-muted-foreground">{r.rejectReason}</p>
                      ) : null}
                      {r.status === "DIBATALKAN" && r.cancelReason ? (
                        <p className="mt-1 max-w-48 text-xs text-muted-foreground">{r.cancelReason}</p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {r.status === "TERBIT" ? (
                          <>
                            <Button size="sm" variant="outline" onClick={() => setDownloadFor(r)}>
                              <Download className="size-3.5" />
                              Unduh
                            </Button>
                            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setReasonFor({ row: r, kind: "revoke" })}>
                              <Ban className="size-3.5" />
                              Batalkan
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" nativeButton={false} render={<a href={pdfHref(r.publicId)} target="_blank" rel="noreferrer" />}>
                            <Eye className="size-3.5" />
                            Pratinjau
                          </Button>
                        )}
                        {r.status === "MENUNGGU" ? (
                          <Button size="sm" disabled={busy || !signerName} onClick={() => process(r)}>
                            {approvalMode === "HR_ONLY" ? <CheckCircle2 className="size-3.5" /> : <Send className="size-3.5" />}
                            {busy ? "Memproses…" : processLabel}
                          </Button>
                        ) : null}
                        {r.status === "MENUNGGU" || r.status === "MENUNGGU_TTD" ? (
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setReasonFor({ row: r, kind: "reject" })}>
                            <XCircle className="size-3.5" />
                            Tolak
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {creating ? (
        <CreateDialog employees={employees} approvalMode={approvalMode} signerName={signerName} onClose={() => setCreating(false)} />
      ) : null}
      {reasonFor ? (
        <ReasonDialog
          title={reasonFor.kind === "reject" ? "Tolak Pengajuan SKK" : "Batalkan Surat"}
          description={
            reasonFor.kind === "reject"
              ? `Pengajuan ${reasonFor.row.employeeName} akan ditolak. Alasan dikirim ke pegawai.`
              : `Surat ${reasonFor.row.letterNumber} akan dibatalkan. Nomor tidak dipakai ulang dan verifikasi QR menampilkan status Dibatalkan.`
          }
          confirmLabel={reasonFor.kind === "reject" ? "Tolak" : "Batalkan Surat"}
          onSubmit={(reason) =>
            reasonFor.kind === "reject" ? rejectSkkAction(reasonFor.row.publicId, reason) : revokeSkkAction(reasonFor.row.publicId, reason)
          }
          onClose={() => setReasonFor(null)}
        />
      ) : null}
      {downloadFor ? <DownloadDialog row={downloadFor} onClose={() => setDownloadFor(null)} /> : null}
    </section>
  )
}

function CreateDialog({
  employees,
  approvalMode,
  signerName,
  onClose,
}: {
  employees: Option[]
  approvalMode: HrLetterApprovalModeValue
  signerName: string | null
  onClose: () => void
}) {
  const [employee, setEmployee] = useState("")
  const [value, setValue] = useState<SkkRequestValue>(EMPTY_SKK_REQUEST)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function submit() {
    setError(null)
    if (!employee) return setError("Pilih pegawai.")
    if (!value.purposeKey) return setError("Pilih keperluan surat.")
    startTransition(async () => {
      const res = await createSkkForEmployeeAction({ ...value, employeePublicId: employee })
      if (!res.ok) return setError(res.error)
      toast.success(res.message)
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat Surat Keterangan Kerja</DialogTitle>
          <DialogDescription>
            {approvalMode === "HR_ONLY"
              ? `Surat langsung terbit bernomor dengan tanda tangan ${signerName ?? "penandatangan"}.`
              : `Surat diteruskan ke ${signerName ?? "penandatangan"} untuk ditandatangani.`}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-2">
            <Label>Pegawai</Label>
            <Select value={employee} onValueChange={(v) => setEmployee(String(v ?? ""))} items={employees}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Pilih pegawai" />
              </SelectTrigger>
              <SelectContent>
                {employees.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <SkkRequestFields value={value} onChange={setValue} noteLabel="Catatan internal" />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <Button onClick={submit} disabled={isPending || !signerName}>
            {isPending ? "Memproses…" : approvalMode === "HR_ONLY" ? "Terbitkan" : "Teruskan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ReasonDialog({
  title,
  description,
  confirmLabel,
  onSubmit,
  onClose,
}: {
  title: string
  description: string
  confirmLabel: string
  onSubmit: (reason: string) => Promise<{ ok: true; message: string } | { ok: false; error: string }>
  onClose: () => void
}) {
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function submit() {
    setError(null)
    if (reason.trim().length < 3) return setError("Tuliskan alasannya.")
    startTransition(async () => {
      const res = await onSubmit(reason)
      if (!res.ok) return setError(res.error)
      toast.success(res.message)
      onClose()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="reason">Alasan</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={HR_LETTER_REASON_MAX} rows={3} />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Kembali
          </Button>
          <Button variant="destructive" onClick={submit} disabled={isPending}>
            {isPending ? "Memproses…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// Unduh surat terbit; HR bisa menambahkan keterangan penghasilan (diisi
// manual, tidak disimpan — hanya tercetak di PDF yang diunduh).
function DownloadDialog({ row, onClose }: { row: HrLetterRow; onClose: () => void }) {
  const [withSalary, setWithSalary] = useState(false)
  const [amount, setAmount] = useState("")
  const salary = Number(amount.replace(/\D/g, ""))
  const invalid = withSalary && !(salary > 0)

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Unduh Surat Keterangan Kerja</DialogTitle>
          <DialogDescription>
            {row.letterNumber} · {row.employeeName}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <label className="flex items-start gap-3 rounded-lg border p-3">
            <Checkbox checked={withSalary} onCheckedChange={(v) => setWithSalary(!!v)} className="mt-0.5" />
            <span>
              <span className="block text-sm font-medium">Sertakan keterangan penghasilan</span>
              <span className="block text-xs text-muted-foreground">
                Nominal diisi manual dan hanya tercetak di PDF ini, tidak disimpan maupun ditampilkan di verifikasi QR.
              </span>
            </span>
          </label>
          {withSalary ? (
            <div className="grid gap-2">
              <Label htmlFor="salary">Penghasilan bruto per bulan (Rp)</Label>
              <Input
                id="salary"
                inputMode="numeric"
                value={amount ? Number(amount.replace(/\D/g, "") || 0).toLocaleString("id-ID") : ""}
                onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="Mis. 5.000.000"
              />
            </div>
          ) : null}
        </div>
        <DialogFooter>
          <Button
            variant="outline"
            nativeButton={false}
            disabled={invalid}
            render={<a href={invalid ? undefined : pdfHref(row.publicId, { salary: withSalary ? salary : undefined })} target="_blank" rel="noreferrer" />}
          >
            <Eye className="size-4" />
            Lihat
          </Button>
          <Button
            nativeButton={false}
            disabled={invalid}
            render={<a href={invalid ? undefined : pdfHref(row.publicId, { download: true, salary: withSalary ? salary : undefined })} />}
          >
            <Download className="size-4" />
            Unduh PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
