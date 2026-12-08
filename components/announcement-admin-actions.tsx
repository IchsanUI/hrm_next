"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { BellRing, CalendarX2, Copy, Loader2, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import {
  cancelScheduleAction,
  deleteAnnouncementDraftAction,
  duplicateAnnouncementAction,
  remindUnreadAnnouncementAction,
  withdrawAnnouncementAction,
} from "@/server/actions/announcements"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Status = "DRAF" | "TERJADWAL" | "TERBIT" | "DITARIK"

// Aksi pada satu pengumuman: tarik / hapus / batalkan jadwal / salin / ingatkan.
export function AnnouncementAdminActions({
  publicId,
  title,
  status,
  pendingCount = 0,
  reminderBlockedUntil = null,
}: {
  publicId: string
  title: string
  status: Status
  // penerima yang belum membaca (untuk tombol Ingatkan)
  pendingCount?: number
  // ISO waktu pengingat berikutnya boleh dikirim; null = boleh sekarang
  // (server yang menentukan sudah lewat atau belum — tidak dihitung di klien)
  reminderBlockedUntil?: string | null
}) {
  const router = useRouter()
  const [open, setOpen] = useState<"tarik" | "hapus" | null>(null)
  const [reason, setReason] = useState("")
  const [isPending, startTransition] = useTransition()

  function refresh(next?: string) {
    if (next) router.push(next)
    router.refresh()
  }

  function run() {
    startTransition(async () => {
      const result = open === "tarik" ? await withdrawAnnouncementAction(publicId, reason) : await deleteAnnouncementDraftAction(publicId)
      if (result?.error) {
        toast.error(result.error)
        return
      }
      toast.success(open === "tarik" ? "Pengumuman ditarik." : "Dihapus.")
      setOpen(null)
      refresh(open === "hapus" ? "/admin/pengumuman" : `/admin/pengumuman/${publicId}`)
    })
  }

  function simple(fn: () => Promise<{ error?: string; publicId?: string; recipientCount?: number } | undefined>, ok: (r: { publicId?: string; recipientCount?: number }) => void) {
    startTransition(async () => {
      const result = await fn()
      if (result?.error) {
        toast.error(result.error)
        return
      }
      ok(result ?? {})
    })
  }

  const blocked = !!reminderBlockedUntil

  return (
    <>
      <Button
        variant="outline"
        disabled={isPending}
        onClick={() =>
          simple(
            () => duplicateAnnouncementAction(publicId),
            (r) => {
              toast.success("Disalin menjadi draf baru.")
              refresh(`/admin/pengumuman/${r.publicId}/ubah`)
            }
          )
        }
      >
        <Copy className="size-4" />
        Salin
      </Button>

      {status === "TERBIT" ? (
        <>
          <Button
            variant="outline"
            disabled={isPending || pendingCount === 0 || !!blocked}
            title={
              pendingCount === 0
                ? "Semua penerima sudah membaca"
                : blocked
                  ? `Pengingat sudah dikirim. Bisa lagi ${new Date(reminderBlockedUntil!).toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`
                  : "Kirim notifikasi ulang ke yang belum membaca"
            }
            onClick={() =>
              simple(
                () => remindUnreadAnnouncementAction(publicId),
                (r) => {
                  toast.success(`Pengingat dikirim ke ${r.recipientCount ?? 0} orang.`)
                  refresh()
                }
              )
            }
          >
            <BellRing className="size-4" />
            Ingatkan {pendingCount} orang
          </Button>
          <Button variant="outline" onClick={() => setOpen("tarik")}>
            <Undo2 className="size-4" />
            Tarik
          </Button>
        </>
      ) : null}

      {status === "TERJADWAL" ? (
        <Button
          variant="outline"
          disabled={isPending}
          onClick={() =>
            simple(
              () => cancelScheduleAction(publicId),
              () => {
                toast.success("Jadwal dibatalkan — kembali menjadi draf.")
                refresh()
              }
            )
          }
        >
          <CalendarX2 className="size-4" />
          Batalkan Jadwal
        </Button>
      ) : null}

      {status === "DRAF" || status === "TERJADWAL" ? (
        <Button variant="outline" onClick={() => setOpen("hapus")}>
          <Trash2 className="size-4" />
          Hapus
        </Button>
      ) : null}

      <Dialog open={open !== null} onOpenChange={(o) => !o && !isPending && setOpen(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{open === "tarik" ? "Tarik pengumuman?" : "Hapus pengumuman?"}</DialogTitle>
            <DialogDescription>
              “{title}” —{" "}
              {open === "tarik"
                ? "pengumuman hilang dari semua penerima, tetapi tetap tersimpan di arsip admin."
                : "dihapus permanen beserta lampirannya."}
            </DialogDescription>
          </DialogHeader>
          {open === "tarik" ? (
            <div className="grid gap-1.5">
              <Label htmlFor="withdraw-reason">Alasan penarikan</Label>
              <Textarea id="withdraw-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(null)} disabled={isPending}>
              Batal
            </Button>
            <Button variant="destructive" onClick={run} disabled={isPending}>
              {isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              {open === "tarik" ? "Tarik Pengumuman" : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
