"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useTransition } from "react"
import { getStroke } from "perfect-freehand"
import { toast } from "sonner"
import { Eraser, PenLine, Save, Undo2 } from "lucide-react"

import { saveOwnSignatureAction } from "@/server/actions/employee-self-update"
import type { SignatureKind } from "@/lib/employee-signature-storage"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

// Tanda tangan / paraf digital. Kartu hanya menampilkan yang tersimpan + tombol
// "Gambar"; menggambarnya di pop-up (layar penuh di HP) supaya kanvasnya luas.
// Goresan memakai perfect-freehand: tebal-tipis mengikuti kecepatan (atau tekanan
// stylus) dan kedua ujungnya meruncing seperti tinta pulpen. Hasilnya PNG
// transparan yang dipangkas & disimpan server (lib/employee-signature-storage.ts).

type Pt = [number, number, number] // x, y (px CSS), tekanan
type Stroke = { points: Pt[]; done: boolean; pen: boolean }

const INK = "#0b1b3a"
const TAPER_START = 10
const TAPER_END = 46

function outlinePath(points: number[][]) {
  const path = new Path2D()
  if (points.length < 2) return path
  path.moveTo(points[0][0], points[0][1])
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2
    const my = (points[i][1] + points[i + 1][1]) / 2
    path.quadraticCurveTo(points[i][0], points[i][1], mx, my)
  }
  path.closePath()
  return path
}

export function SignatureDrawCard({
  kind,
  title,
  description,
  currentUrl,
}: {
  kind: SignatureKind
  title: string
  description: string
  currentUrl: string | null
}) {
  const [open, setOpen] = useState(false)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex items-center gap-3 rounded-md border bg-muted/30 p-2">
          <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded bg-white">
            {currentUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={currentUrl} alt={`${title} saat ini`} className="max-h-14 max-w-[7.5rem] object-contain" />
            ) : (
              <span className="text-[11px] text-muted-foreground">Belum ada</span>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {currentUrl ? "Tersimpan saat ini — menyimpan gambar baru akan menggantikannya." : "Belum ada yang tersimpan."}
          </p>
        </div>
        <Button type="button" className="w-fit" onClick={() => setOpen(true)}>
          <PenLine className="size-4" />
          {currentUrl ? `Gambar Ulang ${title}` : `Gambar ${title}`}
        </Button>
      </CardContent>
      {open ? <SignatureDialog kind={kind} title={title} onClose={() => setOpen(false)} /> : null}
    </Card>
  )
}

function SignatureDialog({ kind, title, onClose }: { kind: SignatureKind; title: string; onClose: () => void }) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const size = useRef({ w: 0, h: 0 })
  const [strokeCount, setStrokeCount] = useState(0)
  // Isi pop-up dipasang setelah komponen ini, jadi efek ukuran menunggu elemennya ada.
  const [padMounted, setPadMounted] = useState(false)
  const [isPending, startTransition] = useTransition()

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")!
    const dpr = window.devicePixelRatio || 1
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, size.current.w, size.current.h)
    ctx.fillStyle = INK
    // Ketebalan dasar mengikuti lebar kanvas (HP kecil tetap terbaca, layar besar tidak tebal).
    const base = Math.min(8.5, Math.max(5, size.current.w / 85))
    for (const s of strokes.current) {
      const outline = getStroke(s.points, {
        size: base,
        thinning: 0.5,
        smoothing: 0.6,
        streamline: 0.5,
        simulatePressure: !s.pen,
        last: s.done,
        start: { taper: s.done ? TAPER_START : 0, cap: true },
        end: { taper: s.done ? TAPER_END : 0, cap: true },
      })
      ctx.fill(outlinePath(outline))
    }
  }, [])

  // Ukuran kanvas mengikuti wadahnya (layar penuh di HP, termasuk saat diputar).
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!padMounted || !wrap || !canvas) return
    const apply = () => {
      // clientWidth/Height = ukuran layout ASLI. getBoundingClientRect ikut terkena
      // skala animasi buka pop-up (zoom-in 95%) dan membuat kanvas ~5% terlalu kecil
      // sehingga goresan tampak bergeser dari posisi jari/kursor.
      const w = Math.max(1, wrap.clientWidth)
      const h = Math.max(1, wrap.clientHeight)
      const prev = size.current
      if (prev.w && prev.h && (prev.w !== w || prev.h !== h)) {
        const sx = w / prev.w
        const sy = h / prev.h
        for (const s of strokes.current) s.points = s.points.map(([x, y, p]) => [x * sx, y * sy, p] as Pt)
      }
      size.current = { w, h }
      const dpr = window.devicePixelRatio || 1
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      redraw()
    }
    apply()
    const observer = new ResizeObserver(apply)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [redraw, padMounted])

  // Cegah layar ikut tergulir saat menggambar dengan jari.
  useEffect(() => {
    const canvas = canvasRef.current
    if (!padMounted || !canvas) return
    const prevent = (e: TouchEvent) => e.preventDefault()
    canvas.addEventListener("touchmove", prevent, { passive: false })
    return () => canvas.removeEventListener("touchmove", prevent)
  }, [padMounted])

  // Koordinat pointer → piksel CSS kanvas, dikoreksi bila elemen sedang ter-skala (animasi).
  const toPoint = (event: PointerEvent | React.PointerEvent, canvas: HTMLCanvasElement): Pt => {
    const rect = canvas.getBoundingClientRect()
    const sx = rect.width ? canvas.clientWidth / rect.width : 1
    const sy = rect.height ? canvas.clientHeight / rect.height : 1
    return [
      (event.clientX - rect.left) * sx,
      (event.clientY - rect.top) * sy,
      event.pointerType === "pen" ? event.pressure || 0.5 : 0.5,
    ]
  }

  function handleDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    strokes.current.push({ points: [toPoint(event, event.currentTarget)], done: false, pen: event.pointerType === "pen" })
    redraw()
  }

  function handleMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const stroke = strokes.current.at(-1)
    if (!stroke || stroke.done) return
    const native = event.nativeEvent
    const events = native.getCoalescedEvents?.() ?? []
    for (const e of events.length ? events : [native]) stroke.points.push(toPoint(e, event.currentTarget))
    redraw()
  }

  function handleUp() {
    const stroke = strokes.current.at(-1)
    if (!stroke || stroke.done) return
    stroke.done = true // ujung diruncingkan
    redraw()
    setStrokeCount(strokes.current.length)
  }

  function undo() {
    strokes.current.pop()
    redraw()
    setStrokeCount(strokes.current.length)
  }

  function clear() {
    strokes.current = []
    redraw()
    setStrokeCount(0)
  }

  function save() {
    canvasRef.current!.toBlob((blob) => {
      if (!blob) return toast.error("Gambar tidak bisa dibaca. Coba lagi.")
      const formData = new FormData()
      formData.set("image", new File([blob], `${kind}.png`, { type: "image/png" }))
      startTransition(async () => {
        const result = await saveOwnSignatureAction(kind, formData)
        if (result?.error) {
          toast.error(result.error)
          return
        }
        toast.success(`${title} berhasil disimpan.`)
        onClose()
      })
    }, "image/png")
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !isPending && onClose()}>
      <DialogContent
        className="flex h-dvh w-full max-w-none flex-col gap-3 rounded-none p-3 max-sm:fixed max-sm:inset-0 sm:h-auto sm:max-w-3xl sm:rounded-xl sm:p-4"
      >
        <DialogHeader className="pr-8">
          <DialogTitle>Gambar {title}</DialogTitle>
          <DialogDescription>
            Gambar langsung di kotak putih dengan jari, stylus, atau mouse. Di HP, putar ke mode lanskap untuk ruang lebih lebar.
          </DialogDescription>
        </DialogHeader>

        {/* Latar putih tetap (tinta gelap) agar terbaca di mode gelap. */}
        <div
          ref={(el) => {
            wrapRef.current = el
            setPadMounted(!!el)
          }}
          className="relative min-h-0 flex-1 overflow-hidden rounded-lg border bg-white sm:aspect-[5/2] sm:flex-none"
        >
          <div className="pointer-events-none absolute inset-x-4 top-[78%] border-t border-slate-300" />
          <canvas
            ref={canvasRef}
            aria-label={`Kotak gambar ${title}`}
            onPointerDown={handleDown}
            onPointerMove={handleMove}
            onPointerUp={handleUp}
            onPointerCancel={handleUp}
            className="absolute inset-0 block h-full w-full cursor-crosshair touch-none"
          />
          {strokeCount === 0 ? (
            <p className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-slate-400">
              Mulai menggambar di sini
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={undo} disabled={strokeCount === 0 || isPending}>
              <Undo2 className="size-4" />
              Urungkan
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={clear} disabled={strokeCount === 0 || isPending}>
              <Eraser className="size-4" />
              Hapus
            </Button>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose} disabled={isPending}>
              Batal
            </Button>
            <Button type="button" onClick={save} disabled={strokeCount === 0 || isPending}>
              <Save className="size-4" />
              {isPending ? "Menyimpan..." : "Simpan"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
