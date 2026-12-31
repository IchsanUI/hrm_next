"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarClock, FileText, ImageIcon, Loader2, Megaphone, Paperclip, Search, Send, Users, X } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import {
  ANNOUNCEMENT_AUDIENCES,
  ANNOUNCEMENT_AUDIENCE_HINT,
  ANNOUNCEMENT_AUDIENCE_LABEL,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_HINT,
  ANNOUNCEMENT_CATEGORY_LABEL,
  ANNOUNCEMENT_LIMITS,
  type AnnouncementAudienceValue,
  type AnnouncementCategoryValue,
} from "@/lib/announcement-labels"
import { ANNOUNCEMENT_MIN_SCHEDULE_MINUTES } from "@/lib/announcement-labels"
import type { AnnouncementTemplate } from "@/lib/announcement-templates"
import { postLibraryForm } from "@/lib/library-upload-client"
import { previewAnnouncementAudienceAction } from "@/server/actions/announcements"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

export type AnnouncementFormValues = {
  publicId?: string
  status?: "DRAF" | "TERJADWAL" | "TERBIT"
  title: string
  body: string
  category: AnnouncementCategoryValue
  senderUnit: string
  linkUrl: string
  expiresAt: string // yyyy-mm-dd
  scheduledAt: string // yyyy-mm-ddThh:mm (waktu setempat), kosong = tidak dijadwalkan
  pinned: boolean
  mustAcknowledge: boolean
  audience: AnnouncementAudienceValue
  departmentIds: number[]
  employeeIds: number[]
  attachments: { id: number; kind: "PDF" | "GAMBAR"; originalName: string }[]
}

type DepartmentOption = { id: number; name: string }
type EmployeeOption = { id: number; name: string; employeeNumber: string; departmentName: string }

const MB = 1024 * 1024

type SaveResult = { error?: string; success?: boolean; publicId?: string; recipientCount?: number }

export function AnnouncementForm({
  initial,
  departments,
  employees,
  categories,
  templates = [],
  quotaRemaining = null,
}: {
  initial: AnnouncementFormValues
  departments: DepartmentOption[]
  employees: EmployeeOption[]
  categories: AnnouncementCategoryValue[]
  templates?: AnnouncementTemplate[]
  // sisa batas kirim harian (HR); null = tanpa batas
  quotaRemaining?: number | null
}) {
  const router = useRouter()
  const isPublished = initial.status === "TERBIT"
  const isNew = !initial.publicId
  const [values, setValues] = useState(initial)
  const [removed, setRemoved] = useState<number[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [count, setCount] = useState<number | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [pendingTemplate, setPendingTemplate] = useState<AnnouncementTemplate | null>(null)
  const [mode, setMode] = useState<"sekarang" | "jadwal">(initial.scheduledAt ? "jadwal" : "sekarang")
  const [isPending, startTransition] = useTransition()
  // Pengunci klik ganda — isPending baru true setelah render berikutnya, jadi
  // dua klik yang sangat cepat masih bisa lolos kalau cuma mengandalkannya.
  const submittingRef = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const set = <K extends keyof AnnouncementFormValues>(key: K, value: AnnouncementFormValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }))

  // Pratinjau jumlah penerima (ditunda sedikit agar tidak menembak server tiap klik).
  useEffect(() => {
    if (isPublished) return
    let cancelled = false
    const timer = setTimeout(async () => {
      const result = await previewAnnouncementAudienceAction(values.audience, values.departmentIds, values.employeeIds)
      if (!cancelled) setCount("count" in result ? result.count : null)
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isPublished, values.audience, values.departmentIds, values.employeeIds])

  const keptAttachments = values.attachments.filter((a) => !removed.includes(a.id))
  const totalBytes = files.reduce((n, f) => n + f.size, 0)

  function addFiles(list: FileList | null) {
    if (!list) return
    const next = [...files, ...Array.from(list)]
    setFiles(next)
    if (fileInput.current) fileInput.current.value = ""
  }

  function applyTemplate(t: AnnouncementTemplate) {
    setValues((v) => ({
      ...v,
      title: t.title,
      body: t.body,
      category: categories.includes(t.category) ? t.category : v.category,
      pinned: t.pinned ?? false,
      mustAcknowledge: t.mustAcknowledge ?? false,
    }))
    setPendingTemplate(null)
  }

  function submit(intent: "draf" | "terbit" | "jadwal") {
    if (submittingRef.current) return
    submittingRef.current = true
    const fd = new FormData()
    if (values.publicId) fd.set("publicId", values.publicId)
    fd.set("intent", intent)
    fd.set("title", values.title)
    fd.set("body", values.body)
    fd.set("category", values.category)
    fd.set("senderUnit", values.senderUnit)
    fd.set("linkUrl", values.linkUrl)
    fd.set("expiresAt", values.expiresAt)
    if (intent === "jadwal") fd.set("scheduledAt", values.scheduledAt)
    fd.set("audience", values.audience)
    if (values.pinned) fd.set("pinned", "on")
    if (values.mustAcknowledge) fd.set("mustAcknowledge", "on")
    values.departmentIds.forEach((id) => fd.append("departmentId", String(id)))
    values.employeeIds.forEach((id) => fd.append("employeeId", String(id)))
    removed.forEach((id) => fd.append("removeAttachmentId", String(id)))
    files.forEach((f) => fd.append("files", f))

    startTransition(async () => {
      let result: SaveResult
      try {
        result = await postLibraryForm<SaveResult>("/api/pengumuman/simpan", fd)
      } catch {
        submittingRef.current = false
        toast.error("Gagal menyimpan pengumuman. Periksa koneksi lalu coba lagi.")
        return
      }
      if (result.error) {
        submittingRef.current = false
        setConfirmOpen(false)
        toast.error(result.error)
        if (result.publicId) router.replace(`/admin/pengumuman/${result.publicId}/ubah`)
        return
      }
      toast.success(
        intent === "terbit"
          ? `Pengumuman terbit ke ${result.recipientCount ?? 0} penerima.`
          : intent === "jadwal"
            ? "Pengumuman dijadwalkan."
            : isPublished
            ? "Perubahan disimpan."
            : "Draf disimpan."
      )
      router.push(result.publicId ? `/admin/pengumuman/${result.publicId}` : "/admin/pengumuman")
      router.refresh()
    })
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit("draf")
      }}
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="grid min-w-0 content-start gap-5">
        <section className="grid gap-4 rounded-lg border bg-card p-4">
        <p className="flex items-center gap-1.5 text-sm font-semibold">
          <Megaphone className="size-4" />
          Isi pengumuman
        </p>
        {isNew && templates.length ? (
          <div className="grid gap-1.5">
            <Label>Mulai dari template (opsional)</Label>
            <div className="flex flex-wrap gap-1.5">
              {templates.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => (values.title.trim() || values.body.trim() ? setPendingTemplate(t) : applyTemplate(t))}
                  className="rounded-full border bg-background px-2.5 py-1 text-xs font-medium hover:bg-muted"
                >
                  {t.label}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Ganti bagian dalam [kurung siku] sebelum menerbitkan.</p>
          </div>
        ) : null}

        <div className="grid gap-1.5">
          <Label htmlFor="ann-title">Judul</Label>
          <Input
            id="ann-title"
            value={values.title}
            maxLength={ANNOUNCEMENT_LIMITS.titleMax}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Mis. Pemeliharaan sistem Sabtu malam"
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="ann-body">Isi pengumuman</Label>
          <Textarea
            id="ann-body"
            value={values.body}
            maxLength={ANNOUNCEMENT_LIMITS.bodyMax}
            onChange={(e) => set("body", e.target.value)}
            rows={10}
            placeholder={"Tulis isi pengumuman.\n\nBaris kosong = paragraf baru. Awali baris dengan \"- \" untuk daftar, dan **teks** untuk menebalkan."}
          />
          <p className="text-xs text-muted-foreground">
            {values.body.length}/{ANNOUNCEMENT_LIMITS.bodyMax} karakter · alamat https:// otomatis menjadi tautan.
          </p>
        </div>

        </section>

        <section className="grid gap-4 rounded-lg border bg-card p-4">
        <div className="grid gap-2">
          <p className="text-sm font-semibold">Kategori</p>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3" role="radiogroup" aria-label="Kategori">
            {ANNOUNCEMENT_CATEGORIES.map((c) => {
              const allowed = categories.includes(c)
              return (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={values.category === c}
                  disabled={!allowed}
                  onClick={() => set("category", c)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    values.category === c ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
                  )}
                >
                  <span className="block text-sm font-medium">{ANNOUNCEMENT_CATEGORY_LABEL[c]}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{ANNOUNCEMENT_CATEGORY_HINT[c]}</span>
                </button>
              )
            })}
          </div>
        </div>

        </section>

        <section className="grid gap-4 rounded-lg border bg-card p-4">
        <div className="grid gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Paperclip className="size-4" />
            Lampiran
          </p>
          <p className="text-xs text-muted-foreground">
            Gambar (PNG/JPG/WebP, maks. {ANNOUNCEMENT_LIMITS.imageMaxBytes / MB} MB, {ANNOUNCEMENT_LIMITS.maxImages} gambar) tampil di
            bawah isi; PDF (maks. {ANNOUNCEMENT_LIMITS.pdfMaxBytes / MB} MB, {ANNOUNCEMENT_LIMITS.maxPdf} berkas) dapat dibuka dan diunduh.
          </p>
          {isPublished ? (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Lampiran tidak dapat diubah setelah pengumuman terbit.
            </p>
          ) : null}
          <ul className="grid gap-1.5">
            {keptAttachments.map((a) => (
              <li key={a.id} className="flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm">
                {a.kind === "PDF" ? <FileText className="size-4 shrink-0" /> : <ImageIcon className="size-4 shrink-0" />}
                <span className="min-w-0 flex-1 truncate">{a.originalName}</span>
                {!isPublished ? (
                  <button type="button" aria-label="Hapus lampiran" onClick={() => setRemoved((r) => [...r, a.id])}>
                    <X className="size-4 text-muted-foreground hover:text-foreground" />
                  </button>
                ) : null}
              </li>
            ))}
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-2 rounded-md border border-dashed px-3 py-1.5 text-sm">
                <Paperclip className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{(f.size / MB).toFixed(1)} MB</span>
                <button type="button" aria-label="Batal pilih" onClick={() => setFiles((l) => l.filter((_, j) => j !== i))}>
                  <X className="size-4 text-muted-foreground hover:text-foreground" />
                </button>
              </li>
            ))}
          </ul>
          {!isPublished ? (
            <div>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept="application/pdf,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => addFiles(e.target.files)}
              />
              <Button type="button" variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
                <Paperclip className="size-4" />
                Tambah berkas
              </Button>
              {totalBytes > ANNOUNCEMENT_LIMITS.totalMaxBytes ? (
                <p className="mt-1 text-xs text-destructive">
                  Total berkas baru {(totalBytes / MB).toFixed(1)} MB melebihi batas {ANNOUNCEMENT_LIMITS.totalMaxBytes / MB} MB sekali simpan.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        </section>
      </div>

      <div className="grid min-w-0 content-start gap-5">
        <div className="grid gap-3 rounded-lg border bg-card p-4">
          <p className="text-sm font-semibold">Pengirim</p>
          <div className="grid gap-1.5">
            <Label htmlFor="ann-sender">Nama unit pengirim</Label>
            <Input
              id="ann-sender"
              value={values.senderUnit}
              maxLength={ANNOUNCEMENT_LIMITS.senderUnitMax}
              onChange={(e) => set("senderUnit", e.target.value)}
              placeholder="Admin Sistem"
            />
            <p className="text-xs text-muted-foreground">
              Tampil ke penerima bersama nama pembuat. Semua pengiriman tercatat di Log Aktivitas.
            </p>
          </div>
        </div>

        <div className="grid gap-3 rounded-lg border bg-card p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Users className="size-4" />
            Penerima
          </p>
          {isPublished ? (
            <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
              Sasaran tidak dapat diubah setelah pengumuman terbit.
            </p>
          ) : null}
          <div className="grid gap-1.5" role="radiogroup" aria-label="Sasaran penerima">
            {ANNOUNCEMENT_AUDIENCES.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={values.audience === a}
                disabled={isPublished}
                onClick={() => set("audience", a)}
                className={cn(
                  "rounded-md border px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                  values.audience === a ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
                )}
              >
                <span className="block text-sm font-medium">{ANNOUNCEMENT_AUDIENCE_LABEL[a]}</span>
                <span className="block text-xs text-muted-foreground">{ANNOUNCEMENT_AUDIENCE_HINT[a]}</span>
              </button>
            ))}
          </div>

          {values.audience === "BAGIAN" ? (
            <DepartmentPicker
              departments={departments}
              selected={values.departmentIds}
              onChange={(ids) => set("departmentIds", ids)}
              disabled={isPublished}
            />
          ) : null}
          {values.audience === "ORANG" ? (
            <EmployeePicker
              employees={employees}
              selected={values.employeeIds}
              onChange={(ids) => set("employeeIds", ids)}
              disabled={isPublished}
            />
          ) : null}

          {!isPublished ? (
            <p className="rounded-md bg-primary/5 px-3 py-2 text-sm">
              {count === null ? "Menghitung penerima…" : <>Akan dikirim ke <strong>{count} orang</strong>.</>}
            </p>
          ) : null}
        </div>

        <div className="grid gap-3 rounded-lg border bg-card p-4">
          <p className="text-sm font-semibold">Tampilan</p>
          <label className="flex cursor-pointer items-start gap-2 text-sm">
            <Checkbox checked={values.pinned} onCheckedChange={(v) => set("pinned", v === true)} className="mt-0.5" />
            <span>
              <span className="font-medium">Penting — sematkan di dashboard</span>
              <span className="block text-xs text-muted-foreground">Kartu tampil di atas dashboard penerima sampai dibaca atau berakhir.</span>
            </span>
          </label>
          <label className={cn("flex items-start gap-2 text-sm", isPublished ? "cursor-not-allowed opacity-60" : "cursor-pointer")}>
            <Checkbox
              checked={values.mustAcknowledge}
              disabled={isPublished}
              onCheckedChange={(v) => set("mustAcknowledge", v === true)}
              className="mt-0.5"
            />
            <span>
              <span className="font-medium">Wajib baca (jendela)</span>
              <span className="block text-xs text-muted-foreground">
                Muncul sebagai jendela saat penerima membuka aplikasi sampai ia menekan “Saya sudah membaca”.
              </span>
            </span>
          </label>
          <div className="grid gap-1.5">
            <Label htmlFor="ann-expires">Berakhir pada (opsional)</Label>
            <Input id="ann-expires" type="date" value={values.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />
            <p className="text-xs text-muted-foreground">Setelah tanggal ini tidak lagi disematkan/memunculkan jendela; tetap ada di arsip.</p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="ann-link">Tautan terkait (opsional)</Label>
            <Input id="ann-link" value={values.linkUrl} onChange={(e) => set("linkUrl", e.target.value)} placeholder="/pegawai/perpustakaan atau https://…" />
          </div>
        </div>

        {!isPublished ? (
          <div className="grid gap-3 rounded-lg border bg-card p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <CalendarClock className="size-4" />
              Waktu tayang
            </p>
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Waktu tayang">
              {(["sekarang", "jadwal"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn(
                    "rounded-md border px-3 py-2 text-left text-sm font-medium transition-colors",
                    mode === m ? "border-primary bg-primary/5 ring-1 ring-primary" : "hover:bg-muted"
                  )}
                >
                  {m === "sekarang" ? "Terbitkan sekarang" : "Jadwalkan"}
                </button>
              ))}
            </div>
            {mode === "jadwal" ? (
              <div className="grid gap-1.5">
                <Label htmlFor="ann-scheduled">Terbit otomatis pada</Label>
                <Input
                  id="ann-scheduled"
                  type="datetime-local"
                  value={values.scheduledAt}
                  onChange={(e) => set("scheduledAt", e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Penerima ditetapkan saat waktu tayang tiba. Minimal {ANNOUNCEMENT_MIN_SCHEDULE_MINUTES} menit dari sekarang; jadwal bisa dibatalkan sebelum tayang.
                </p>
              </div>
            ) : null}
            {quotaRemaining !== null ? (
              <p className="text-xs text-muted-foreground">
                Sisa batas kirim hari ini: <strong>{quotaRemaining}</strong> pengumuman.
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-wrap gap-2">
          {isPublished ? (
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Simpan Perubahan
            </Button>
          ) : (
            <>
              <Button
                type="button"
                onClick={() => setConfirmOpen(true)}
                disabled={isPending || count === 0 || (mode === "jadwal" && !values.scheduledAt)}
              >
                {isPending ? <Loader2 className="size-4 animate-spin" /> : mode === "jadwal" ? <CalendarClock className="size-4" /> : <Send className="size-4" />}
                {mode === "jadwal" ? "Jadwalkan" : "Terbitkan"}
              </Button>
              <Button type="submit" variant="outline" disabled={isPending}>
                Simpan Draf
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            nativeButton={false}
            render={<Link href={isNew ? "/admin/pengumuman" : `/admin/pengumuman/${initial.publicId}`} />}
          >
            Batal
          </Button>
        </div>
      </div>

      <AlertDialog open={pendingTemplate !== null} onOpenChange={(o) => !o && setPendingTemplate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ganti dengan template “{pendingTemplate?.label}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Judul dan isi yang sudah Anda tulis akan diganti dengan kerangka template. Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => pendingTemplate && applyTemplate(pendingTemplate)}>Ya, ganti</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmOpen} onOpenChange={(open) => !isPending && setConfirmOpen(open)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Megaphone className="size-5" />
              {mode === "jadwal" ? "Jadwalkan pengumuman?" : "Terbitkan pengumuman?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {mode === "jadwal" ? (
                <>
                  “{values.title.trim() || "(tanpa judul)"}” akan terbit otomatis pada{" "}
                  <strong>{values.scheduledAt ? new Date(values.scheduledAt).toLocaleString("id-ID", { dateStyle: "full", timeStyle: "short" }) : "…"}</strong> ke
                  sekitar <strong>{count ?? "…"} orang</strong> (daftar penerima dihitung ulang saat tayang).
                </>
              ) : (
                <>
                  “{values.title.trim() || "(tanpa judul)"}” akan dikirim ke <strong>{count ?? "…"} orang</strong> lewat notifikasi
                  {values.mustAcknowledge ? ", dan jendela wajib baca akan muncul pada mereka" : ""}. Setelah terbit, sasaran dan lampiran tidak dapat diubah.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Periksa lagi</AlertDialogCancel>
            <AlertDialogAction disabled={isPending} onClick={() => submit(mode === "jadwal" ? "jadwal" : "terbit")}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {isPending
                ? mode === "jadwal"
                  ? "Menjadwalkan..."
                  : "Menerbitkan..."
                : mode === "jadwal"
                  ? "Ya, jadwalkan"
                  : "Ya, terbitkan"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  )
}

function DepartmentPicker({
  departments,
  selected,
  onChange,
  disabled,
}: {
  departments: DepartmentOption[]
  selected: number[]
  onChange: (ids: number[]) => void
  disabled?: boolean
}) {
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  return (
    <div className="flex flex-wrap gap-1.5">
      {departments.map((d) => {
        const on = selected.includes(d.id)
        return (
          <button
            key={d.id}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => toggle(d.id)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed",
              on ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted"
            )}
          >
            {d.name}
          </button>
        )
      })}
    </div>
  )
}

function EmployeePicker({
  employees,
  selected,
  onChange,
  disabled,
}: {
  employees: EmployeeOption[]
  selected: number[]
  onChange: (ids: number[]) => void
  disabled?: boolean
}) {
  const [search, setSearch] = useState("")
  const byId = useMemo(() => new Map(employees.map((e) => [e.id, e])), [employees])
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return employees.filter((e) => [e.name, e.employeeNumber, e.departmentName].some((v) => v.toLowerCase().includes(q))).slice(0, 30)
  }, [employees, search])
  const toggle = (id: number) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  return (
    <div className="grid gap-2">
      {selected.length ? (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((id) => (
            <button
              key={id}
              type="button"
              disabled={disabled}
              onClick={() => toggle(id)}
              className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
              title="Klik untuk menghapus"
            >
              {byId.get(id)?.name ?? `Pegawai #${id}`}
              <span aria-hidden>×</span>
            </button>
          ))}
        </div>
      ) : null}
      {!disabled ? (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama, NIP, atau bagian" className="pl-8" />
          </div>
          {matches.length ? (
            <ul className="max-h-44 divide-y overflow-y-auto rounded-md border bg-background">
              {matches.map((e) => (
                <li key={e.id}>
                  <button type="button" onClick={() => toggle(e.id)} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted">
                    <Checkbox checked={selected.includes(e.id)} tabIndex={-1} className="pointer-events-none" />
                    <span className="min-w-0 flex-1 truncate">{e.name}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{e.departmentName}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : search.trim() ? (
            <p className="text-xs text-muted-foreground">Tidak ada pegawai yang cocok.</p>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
