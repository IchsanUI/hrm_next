"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, Loader2, Megaphone } from "lucide-react"

import { acknowledgeAnnouncementAction } from "@/server/actions/announcements"
import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { AnnouncementAttachments, AnnouncementBody, AnnouncementCategoryBadge, type AnnouncementAttachmentView } from "@/components/announcement-body"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export type GateAnnouncement = {
  publicId: string
  title: string
  body: string
  category: AnnouncementCategoryValue
  senderUnit: string
  createdByName: string
  publishedAt: string
  linkUrl: string | null
  attachments: AnnouncementAttachmentView[]
}

// Jendela "wajib baca": tidak bisa ditutup (tanpa tombol X, Esc, atau klik di luar)
// sampai penerima menekan "Saya sudah membaca". Bila ada beberapa, tampil satu per satu.
export function AnnouncementGateDialog({ items }: { items: GateAnnouncement[] }) {
  const router = useRouter()
  const [done, setDone] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()
  const ackButton = useRef<HTMLButtonElement>(null)
  const queue = items.filter((i) => !done.includes(i.publicId))
  const current = queue[0]
  if (!current) return null

  function acknowledge() {
    startTransition(async () => {
      await acknowledgeAnnouncementAction(current.publicId)
      setDone((d) => [...d, current.publicId])
      router.refresh()
    })
  }

  const when = new Date(current.publishedAt).toLocaleString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })

  return (
    <Dialog open onOpenChange={() => {}} disablePointerDismissal>
      <DialogContent
        showCloseButton={false}
        initialFocus={ackButton}
        className="gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        {/* Kepala: label + penghitung */}
        <div className="flex items-center gap-2 border-b bg-primary/5 px-5 py-3 text-xs font-medium text-primary">
          <Megaphone className="size-4" />
          Pengumuman wajib dibaca
          {queue.length > 1 ? (
            <span className="ml-auto rounded-full bg-primary/10 px-2 py-0.5 text-[11px]">1 dari {queue.length}</span>
          ) : null}
        </div>

        <div className="grid max-h-[62vh] min-w-0 grid-cols-1 gap-4 overflow-x-hidden overflow-y-auto px-5 py-5 [&>*]:min-w-0">
          <DialogHeader className="gap-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                {current.senderUnit.trim().charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-semibold">{current.senderUnit}</p>
                <p className="text-xs text-muted-foreground">
                  {current.createdByName} · {when}
                </p>
              </div>
              <span className="shrink-0 sm:ml-auto">
                <AnnouncementCategoryBadge category={current.category} />
              </span>
            </div>
            <DialogTitle className="text-xl leading-snug font-semibold">{current.title}</DialogTitle>
            <DialogDescription className="sr-only">Pengumuman wajib dibaca</DialogDescription>
          </DialogHeader>

          <AnnouncementBody body={current.body} className="text-[15px] text-foreground/90" />

          {current.linkUrl ? (
            <a
              href={current.linkUrl}
              className="inline-flex w-fit items-center rounded-lg border px-3 py-1.5 text-sm font-medium text-primary hover:bg-muted"
              target={current.linkUrl.startsWith("/") ? undefined : "_blank"}
              rel="noopener noreferrer"
            >
              Buka tautan terkait
            </a>
          ) : null}
          <AnnouncementAttachments attachments={current.attachments} />
        </div>

        <DialogFooter className="m-0 items-center gap-3 rounded-none border-t bg-muted/40 px-5 py-3 sm:justify-between">
          <p className="hidden text-xs text-muted-foreground sm:block">Tekan tombol di samping setelah Anda selesai membaca.</p>
          <Button ref={ackButton} onClick={acknowledge} disabled={isPending} className="w-full sm:w-auto">
            {isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}
            Saya sudah membaca
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
