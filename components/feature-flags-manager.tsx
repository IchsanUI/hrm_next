"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertTriangle, CalendarClock, CheckCircle2, Construction, Loader2, Lock, Megaphone, Pencil, Power, Wrench } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import {
  FEATURE_AVAILABLE_MAX,
  FEATURE_DEFAULT_MESSAGE,
  FEATURE_MESSAGE_MAX,
  FEATURE_MIN_SCHEDULE_MINUTES,
  FEATURE_STATUS_LABEL,
  defaultAnnounceBody,
  defaultAnnounceTitle,
  type FeatureStatusValue,
  type LockedStatus,
} from "@/lib/feature-registry"
import { enableFeatureAction, saveFeatureLockAction } from "@/server/actions/feature-flags"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export type FeatureRow = {
  key: string
  label: string
  path: string
  warning: string | null
  status: FeatureStatusValue
  message: string | null
  availableText: string | null
  activateAt: string | null
  announce: boolean
  announceTitle: string | null
  announceBody: string | null
  updatedAt: string | null
  updatedBy: string | null
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
}

// ISO → nilai <input type="datetime-local"> (jam lokal browser).
function toLocalInput(iso: string | null) {
  if (!iso) return ""
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const STATUS_STYLE: Record<FeatureStatusValue, string> = {
  AKTIF: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  PENGEMBANGAN: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  PEMELIHARAAN: "bg-orange-500/10 text-orange-700 dark:text-orange-400",
}
const STATUS_ICON = { AKTIF: CheckCircle2, PENGEMBANGAN: Construction, PEMELIHARAAN: Wrench }

function AnnounceFields({
  label,
  checked,
  onChecked,
  title,
  onTitle,
  body,
  onBody,
}: {
  label: string
  checked: boolean
  onChecked: (v: boolean) => void
  title: string
  onTitle: (v: string) => void
  body: string
  onBody: (v: string) => void
}) {
  return (
    <div className="grid gap-3 rounded-lg border p-3">
      <label className="flex cursor-pointer items-start gap-2.5">
        <Checkbox checked={checked} onCheckedChange={(v) => onChecked(v === true)} className="mt-0.5" />
        <span className="grid gap-0.5">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Megaphone className="size-3.5 text-primary" />
            Umumkan ke pegawai saat aktif kembali
          </span>
          <span className="text-xs text-muted-foreground">
            Pengumuman kategori Pembaruan Sistem langsung terbit ke semua pengguna, dengan tautan ke fitur ini.
          </span>
        </span>
      </label>
      {checked ? (
        <div className="grid gap-2.5 pl-6.5">
          <div className="grid gap-1">
            <Label htmlFor="umum-judul" className="text-xs">
              Judul
            </Label>
            <Input id="umum-judul" value={title} maxLength={200} onChange={(e) => onTitle(e.target.value)} placeholder={defaultAnnounceTitle(label)} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="umum-isi" className="text-xs">
              Isi
            </Label>
            <Textarea id="umum-isi" value={body} rows={3} maxLength={2000} onChange={(e) => onBody(e.target.value)} placeholder={defaultAnnounceBody(label)} />
          </div>
        </div>
      ) : null}
    </div>
  )
}

function LockDialog({ row, onClose }: { row: FeatureRow; onClose: () => void }) {
  const router = useRouter()
  const editing = row.status !== "AKTIF"
  const [status, setStatus] = useState<LockedStatus>(row.status === "PEMELIHARAAN" ? "PEMELIHARAAN" : "PENGEMBANGAN")
  const [message, setMessage] = useState(row.message ?? "")
  const [availableText, setAvailableText] = useState(row.availableText ?? "")
  const [mode, setMode] = useState<"manual" | "jadwal">(row.activateAt ? "jadwal" : "manual")
  const [activateAt, setActivateAt] = useState(toLocalInput(row.activateAt))
  const [announce, setAnnounce] = useState(row.announce)
  const [title, setTitle] = useState(row.announceTitle ?? defaultAnnounceTitle(row.label))
  const [body, setBody] = useState(row.announceBody ?? defaultAnnounceBody(row.label))
  const [pending, startTransition] = useTransition()

  function submit() {
    if (mode === "jadwal" && !activateAt) {
      toast.error("Isi tanggal dan jam aktif kembali.")
      return
    }
    startTransition(async () => {
      const res = await saveFeatureLockAction({
        key: row.key,
        status,
        message,
        availableText,
        activateAt: mode === "jadwal" ? new Date(activateAt).toISOString() : null,
        announce,
        announceTitle: title,
        announceBody: body,
      })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(res.message)
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !pending ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? `Ubah pengaturan ${row.label}` : `Nonaktifkan ${row.label}`}</DialogTitle>
          <DialogDescription>
            Menu tetap tampil di sidebar pegawai tetapi terkunci. HR Admin ikut terkunci; SuperAdmin tetap bisa membuka untuk menguji.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label className="text-xs">Status</Label>
            <div className="grid grid-cols-2 gap-2">
              {(["PENGEMBANGAN", "PEMELIHARAAN"] as LockedStatus[]).map((s) => {
                const Icon = STATUS_ICON[s]
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    aria-pressed={status === s}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                      status === s ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted"
                    )}
                  >
                    <Icon className="size-4 shrink-0" />
                    {FEATURE_STATUS_LABEL[s]}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-1">
            <Label htmlFor="fitur-ket" className="text-xs">
              Keterangan untuk pegawai <span className="font-normal text-muted-foreground">(opsional)</span>
            </Label>
            <Textarea
              id="fitur-ket"
              rows={2}
              value={message}
              maxLength={FEATURE_MESSAGE_MAX}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={FEATURE_DEFAULT_MESSAGE[status]}
            />
            <p className="text-right text-[11px] text-muted-foreground tabular-nums">
              {message.length}/{FEATURE_MESSAGE_MAX}
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label className="text-xs">Aktif kembali</Label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { v: "manual" as const, label: "Manual", hint: "Saya aktifkan sendiri" },
                { v: "jadwal" as const, label: "Otomatis", hint: "Pada tanggal & jam tertentu" },
              ].map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => setMode(o.v)}
                  aria-pressed={mode === o.v}
                  className={cn(
                    "grid rounded-lg border px-3 py-2 text-left transition-colors",
                    mode === o.v ? "border-primary bg-primary/5" : "hover:bg-muted"
                  )}
                >
                  <span className="text-sm font-medium">{o.label}</span>
                  <span className="text-[11px] text-muted-foreground">{o.hint}</span>
                </button>
              ))}
            </div>
            {mode === "jadwal" ? (
              <div className="grid gap-1">
                <Input type="datetime-local" value={activateAt} onChange={(e) => setActivateAt(e.target.value)} aria-label="Tanggal dan jam aktif kembali" />
                <p className="text-[11px] text-muted-foreground">
                  {`Minimal ${FEATURE_MIN_SCHEDULE_MINUTES} menit dari sekarang.`}{" "}Pegawai melihat &quot;Tersedia mulai …&quot; di halaman keterangan.
                </p>
              </div>
            ) : (
              <div className="grid gap-1">
                <Input
                  value={availableText}
                  maxLength={FEATURE_AVAILABLE_MAX}
                  onChange={(e) => setAvailableText(e.target.value)}
                  placeholder="Perkiraan tersedia (opsional), mis. Januari 2027"
                  aria-label="Perkiraan tersedia"
                />
                <p className="text-[11px] text-muted-foreground">Hanya untuk ditampilkan ke pegawai, tidak mengaktifkan otomatis.</p>
              </div>
            )}
          </div>

          <AnnounceFields label={row.label} checked={announce} onChecked={setAnnounce} title={title} onTitle={setTitle} body={body} onBody={setBody} />

          {row.warning && !editing ? (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{row.warning}</span>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Batal
          </Button>
          <Button variant={editing ? "default" : "destructive"} onClick={submit} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Lock className="size-4" />}
            {editing ? "Simpan" : "Nonaktifkan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function EnableDialog({ row, onClose }: { row: FeatureRow; onClose: () => void }) {
  const router = useRouter()
  const [announce, setAnnounce] = useState(row.announce)
  const [title, setTitle] = useState(row.announceTitle ?? defaultAnnounceTitle(row.label))
  const [body, setBody] = useState(row.announceBody ?? defaultAnnounceBody(row.label))
  const [pending, startTransition] = useTransition()

  function submit() {
    startTransition(async () => {
      const res = await enableFeatureAction({ key: row.key, announce, announceTitle: title, announceBody: body })
      if (!res.ok) {
        toast.error(res.error)
        return
      }
      toast.success(res.message)
      onClose()
      router.refresh()
    })
  }

  return (
    <Dialog open onOpenChange={(open) => (!open && !pending ? onClose() : undefined)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Aktifkan kembali {row.label}?</DialogTitle>
          <DialogDescription>
            Fitur langsung bisa dipakai semua pegawai.
            {row.activateAt ? ` Jadwal aktif otomatis (${formatDateTime(row.activateAt)}) dibatalkan.` : ""}
          </DialogDescription>
        </DialogHeader>
        <AnnounceFields label={row.label} checked={announce} onChecked={setAnnounce} title={title} onTitle={setTitle} body={body} onBody={setBody} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Batal
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <Power className="size-4" />}
            Aktifkan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function FeatureFlagsManager({ rows }: { rows: FeatureRow[] }) {
  const [lockTarget, setLockTarget] = useState<FeatureRow | null>(null)
  const [enableTarget, setEnableTarget] = useState<FeatureRow | null>(null)
  const lockedCount = rows.filter((r) => r.status !== "AKTIF").length

  return (
    <section className="rounded-xl border bg-card shadow-sm">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
        <h2 className="text-sm font-semibold">Fitur pegawai</h2>
        <span className="text-xs text-muted-foreground">
          {lockedCount ? `${lockedCount} dari ${rows.length} fitur sedang nonaktif` : `Semua ${rows.length} fitur aktif`}
        </span>
      </header>
      <ul className="divide-y">
        {rows.map((row) => {
          const Icon = STATUS_ICON[row.status]
          const locked = row.status !== "AKTIF"
          return (
            <li key={row.key} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center">
              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", STATUS_STYLE[row.status])}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">{row.label}</p>
                  <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_STYLE[row.status])}>{FEATURE_STATUS_LABEL[row.status]}</span>
                  <span className="font-mono text-[11px] text-muted-foreground">{row.path}</span>
                </div>
                {locked ? (
                  <div className="mt-1 grid gap-0.5 text-xs text-muted-foreground">
                    <p className="truncate" title={row.message ?? undefined}>
                      “{row.message || FEATURE_DEFAULT_MESSAGE[row.status as LockedStatus]}”
                    </p>
                    <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      {row.activateAt ? (
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <CalendarClock className="size-3.5" />
                          Aktif otomatis {formatDateTime(row.activateAt)}
                        </span>
                      ) : (
                        <span>Aktif kembali manual{row.availableText ? ` · perkiraan ${row.availableText}` : ""}</span>
                      )}
                      {row.announce ? (
                        <span className="inline-flex items-center gap-1">
                          <Megaphone className="size-3.5" />
                          Diumumkan saat aktif
                        </span>
                      ) : null}
                      {row.updatedAt ? (
                        <span>
                          Diubah {formatDateTime(row.updatedAt)}
                          {row.updatedBy ? ` oleh ${row.updatedBy}` : ""}
                        </span>
                      ) : null}
                    </p>
                  </div>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-2">
                {locked ? (
                  <>
                    <Button variant="outline" size="sm" onClick={() => setLockTarget(row)}>
                      <Pencil className="size-3.5" />
                      Ubah
                    </Button>
                    <Button size="sm" onClick={() => setEnableTarget(row)}>
                      <Power className="size-3.5" />
                      Aktifkan
                    </Button>
                  </>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setLockTarget(row)}>
                    <Lock className="size-3.5" />
                    Nonaktifkan
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Menu inti (Dashboard, Profil Saya, Pengaturan Akun, Aktivitas Login, Pusat Bantuan, Laporkan Kendala) tidak bisa dinonaktifkan.
        Perubahan berlaku untuk pegawai dalam beberapa detik, tanpa perlu logout.
      </p>

      {lockTarget ? <LockDialog key={lockTarget.key} row={lockTarget} onClose={() => setLockTarget(null)} /> : null}
      {enableTarget ? <EnableDialog key={enableTarget.key} row={enableTarget} onClose={() => setEnableTarget(null)} /> : null}
    </section>
  )
}
