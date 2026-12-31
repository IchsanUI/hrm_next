"use client"

import { useEffect, useRef, useState } from "react"
import type { PDFDocumentProxy } from "pdfjs-dist"
import { AlertTriangle, Loader2 } from "lucide-react"

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

// Pratinjau surat izin di popup — HANYA LIHAT. Halaman PDF digambar ke
// <canvas> lewat pdf.js (bukan <iframe>/penampil PDF bawaan browser), jadi
// tidak ada tombol unduh/cetak dan klik kanan dimatikan. Surat yang belum
// final sudah diberi cap air DRAF/DITOLAK oleh server (letterStatusStamp).
// Catatan: ini mencegah unduh lewat UI, bukan pengamanan mutlak (tangkapan
// layar tetap mungkin).

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null
function loadPdfjs() {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
    return pdfjs
  })
  return pdfjsPromise
}

export type LetterPreviewTarget = { url: string; title: string; subtitle: string }

export function IzinLetterPreviewDialog({
  target,
  onClose,
}: {
  target: LetterPreviewTarget | null
  onClose: () => void
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{target?.title ?? "Surat"}</DialogTitle>
          <DialogDescription>{target?.subtitle}</DialogDescription>
        </DialogHeader>
        {target ? <LetterPages key={target.url} url={target.url} /> : null}
      </DialogContent>
    </Dialog>
  )
}

function LetterPages({ url }: { url: string }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")

  useEffect(() => {
    let cancelled = false
    let doc: PDFDocumentProxy | null = null
    async function load() {
      const pdfjs = await loadPdfjs()
      doc = await pdfjs.getDocument({ url, withCredentials: true }).promise
      const container = containerRef.current
      if (cancelled || !container) return
      container.replaceChildren()
      const width = container.clientWidth || 720
      const ratio = window.devicePixelRatio || 1
      for (let n = 1; n <= doc.numPages; n++) {
        const page = await doc.getPage(n)
        if (cancelled) return
        const base = page.getViewport({ scale: 1 })
        const viewport = page.getViewport({ scale: (width / base.width) * ratio })
        const canvas = document.createElement("canvas")
        canvas.width = viewport.width
        canvas.height = viewport.height
        canvas.style.width = "100%"
        canvas.className = "rounded-sm border bg-white shadow-sm"
        container.appendChild(canvas)
        await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise
      }
      if (!cancelled) setStatus("ready")
    }
    load().catch((error) => {
      if (cancelled) return
      console.error("Gagal memuat surat:", error)
      setStatus("error")
    })
    return () => {
      cancelled = true
      void doc?.destroy()
    }
  }, [url])

  return (
    <div
      className="relative max-h-[75vh] overflow-y-auto rounded-md bg-muted/40 p-3 select-none"
      onContextMenu={(e) => e.preventDefault()}
    >
      {status === "loading" ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Menyiapkan surat...
        </p>
      ) : null}
      {status === "error" ? (
        <p className="flex items-center justify-center gap-2 py-16 text-sm text-destructive">
          <AlertTriangle className="size-4" />
          Surat gagal dimuat. Coba lagi.
        </p>
      ) : null}
      <div ref={containerRef} className="grid gap-3" />
    </div>
  )
}
