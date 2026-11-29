"use client"

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist"
import Link from "next/link"
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Lock,
  Minus,
  PanelLeft,
  Plus,
  Search,
  X,
} from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { applyHighlights, buildHighlightPatterns, type HighlightPatterns } from "@/lib/library-pdf-highlight"
import type { LibrarySnippetSegment } from "@/lib/library-text-labels"

import "./library-pdf-viewer.css"

// Pembaca dokumen Perpustakaan layar penuh: seluruh halaman PDF digulir
// berurutan (pdf.js, hanya halaman di sekitar layar yang digambar), dengan
// sidebar Struktur / Pencarian / Halaman, zoom, dan sorotan kuning untuk kata
// yang dicari. Penampil PDF bawaan browser tidak bisa disorot dari luar.

export type LibraryReaderProps = {
  publicId: string
  title: string
  subtitle: string
  fileUrl: string
  downloadUrl: string
  backHref: string
  citation: string
  classificationLabel: string | null
  description: string | null
  info: { label: string; value: string }[]
  parts: { publicId: string; number: number }[]
  currentPart: number
  initialPage: number | null
  initialQuery: string
}

type Tab = "struktur" | "pencarian" | "halaman"
type PageSize = { w: number; h: number }
type SearchResult = { terms: string[]; pages: { page: number; segments: LibrarySnippetSegment[] }[] }
type OutlineItem = { title: string; dest: string | unknown[] | null; items: OutlineItem[] }

const BASE_WIDTH = 640 // lebar halaman pada zoom 100% (dibatasi lebar layar)
const GAP = 12
const PAD = 16
const OVERSCAN = 1600 // px di atas/bawah layar yang tetap digambar
const ZOOM_STEPS = [50, 75, 100, 125, 150, 200, 250, 300]
const SEARCH_DEBOUNCE_MS = 400

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null
function loadPdfjs() {
  pdfjsPromise ??= import("pdfjs-dist").then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString()
    return pdfjs
  })
  return pdfjsPromise
}

export function LibraryReader(props: LibraryReaderProps) {
  const { publicId, title, subtitle, fileUrl, downloadUrl, backHref, citation, classificationLabel, parts, currentPart } = props
  const scrollRef = useRef<HTMLDivElement>(null)
  const rafRef = useRef(0)

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [sizes, setSizes] = useState<PageSize[]>([])
  const [sizesReady, setSizesReady] = useState(false)
  const [outline, setOutline] = useState<OutlineItem[] | null>(null)
  const [zoom, setZoom] = useState(100)
  const [containerW, setContainerW] = useState(0)
  const [view, setView] = useState({ top: 0, height: 0 })
  const [currentPage, setCurrentPage] = useState(props.initialPage ?? 1)
  const [pageDraft, setPageDraft] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [tab, setTab] = useState<Tab>(props.initialQuery ? "pencarian" : "struktur")

  const [query, setQuery] = useState(props.initialQuery)
  const [results, setResults] = useState<SearchResult | null>(null)
  const [searching, setSearching] = useState(false)
  const [hitIndex, setHitIndex] = useState(-1)
  const [focusPage, setFocusPage] = useState<number | null>(props.initialQuery ? (props.initialPage ?? null) : null)

  const pendingRef = useRef<{ page: number; frac: number; focus?: boolean } | null>(
    props.initialPage ? { page: props.initialPage, frac: 0 } : null
  )
  const initialJumpRef = useRef(!props.initialPage && !!props.initialQuery)
  const numPages = sizes.length

  // Sidebar terbuka bawaan di layar lebar.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca lebar layar sekali saat mount
    setSidebarOpen(window.innerWidth >= 768)
  }, [])

  // Muat dokumen.
  useEffect(() => {
    let cancelled = false
    let task: { destroy: () => Promise<void>; promise: Promise<PDFDocumentProxy> } | null = null
    async function load() {
      const pdfjs = await loadPdfjs()
      task = pdfjs.getDocument({ url: fileUrl, withCredentials: true })
      const doc = await task.promise
      if (cancelled) return
      const first = await doc.getPage(1)
      const v = first.getViewport({ scale: 1 })
      const firstSize = { w: v.width, h: v.height }
      setSizes(Array.from({ length: doc.numPages }, () => firstSize))
      setPdf(doc)
      setStatus("ready")
      doc.getOutline().then((o) => !cancelled && setOutline((o as OutlineItem[] | null) ?? [])).catch(() => !cancelled && setOutline([]))

      // Ukuran semua halaman dibaca bertahap supaya tinggi tiap halaman
      // (dan posisi gulir) akurat untuk dokumen dengan ukuran halaman campuran.
      const all: PageSize[] = Array.from({ length: doc.numPages }, () => firstSize)
      for (let start = 2; start <= doc.numPages; start += 40) {
        const end = Math.min(doc.numPages, start + 39)
        const batch = await Promise.all(
          Array.from({ length: end - start + 1 }, (_, i) => doc.getPage(start + i).then((p) => p.getViewport({ scale: 1 })))
        )
        if (cancelled) return
        batch.forEach((b, i) => (all[start - 1 + i] = { w: b.width, h: b.height }))
        setSizes([...all])
      }
      if (!cancelled) setSizesReady(true)
    }
    load().catch((error) => {
      if (cancelled) return
      console.error("Gagal memuat PDF:", error)
      setStatus("error")
    })
    return () => {
      cancelled = true
      void task?.destroy()
    }
  }, [fileUrl])

  // Lebar & tinggi area baca.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const update = () => {
      setContainerW(el.clientWidth)
      setView((v) => ({ ...v, height: el.clientHeight }))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const targetW = containerW > 0 ? Math.max(180, Math.min(containerW - 2 * PAD, BASE_WIDTH) * (zoom / 100)) : 0
  const layout = useMemo(() => {
    const tops: number[] = []
    const heights: number[] = []
    let y = PAD
    for (const s of sizes) {
      const h = targetW > 0 ? (s.h * targetW) / s.w : 0
      tops.push(y)
      heights.push(h)
      y += h + GAP
    }
    return { tops, heights, total: Math.max(0, y - GAP + PAD) }
  }, [sizes, targetW])

  const pageAt = useCallback(
    (offset: number) => {
      let lo = 0
      let hi = layout.tops.length - 1
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1
        if (layout.tops[mid] <= offset) lo = mid
        else hi = mid - 1
      }
      return lo + 1
    },
    [layout]
  )

  // Lompatan tertunda (halaman awal, ganti zoom) dijalankan setelah tata letak siap.
  useLayoutEffect(() => {
    const el = scrollRef.current
    const p = pendingRef.current
    if (!el || !p || !targetW || !layout.tops.length) return
    if (p.page > 1 && !sizesReady) return
    pendingRef.current = null
    const page = Math.min(Math.max(1, p.page), layout.tops.length)
    el.scrollTop = Math.max(0, layout.tops[page - 1] + p.frac * layout.heights[page - 1] - (p.frac === 0 ? 8 : 0))
    if (p.focus) setFocusPage(page)
  }, [layout, targetW, sizesReady])

  function handleScroll() {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (!el || !layout.tops.length) return
      setView({ top: el.scrollTop, height: el.clientHeight })
      setCurrentPage(pageAt(el.scrollTop + el.clientHeight * 0.3))
    })
  }

  function goToPage(page: number, focus = false) {
    const el = scrollRef.current
    if (!el || !layout.tops.length) return
    const target = Math.min(Math.max(1, page), layout.tops.length)
    el.scrollTop = Math.max(0, layout.tops[target - 1] - 8)
    setCurrentPage(target)
    setView({ top: el.scrollTop, height: el.clientHeight })
    setFocusPage(focus ? target : null)
  }

  function changeZoom(next: number) {
    const el = scrollRef.current
    if (!el || next === zoom) return
    const page = pageAt(el.scrollTop + 1)
    const frac = layout.heights[page - 1] ? (el.scrollTop - layout.tops[page - 1]) / layout.heights[page - 1] : 0
    pendingRef.current = { page, frac: Math.max(0, frac) }
    setZoom(next)
  }
  const zoomStep = (dir: 1 | -1) => {
    const next = dir === 1 ? ZOOM_STEPS.find((z) => z > zoom) : [...ZOOM_STEPS].reverse().find((z) => z < zoom)
    if (next) changeZoom(next)
  }

  // Pencarian di dalam dokumen — debounce, permintaan lama dibatalkan.
  const q = query.trim()
  useEffect(() => {
    if (q.length < 2) {
      /* eslint-disable react-hooks/set-state-in-effect -- kosongkan hasil saat kata kunci dihapus */
      setResults(null)
      setSearching(false)
      setHitIndex(-1)
      /* eslint-enable react-hooks/set-state-in-effect */
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/perpustakaan/${publicId}/cari?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        const data = (await res.json()) as Partial<SearchResult>
        setResults({ terms: data.terms ?? [], pages: data.pages ?? [] })
        setHitIndex(-1)
      } catch (error) {
        if ((error as { name?: string }).name === "AbortError") return
        setResults({ terms: [], pages: [] })
      } finally {
        if (!controller.signal.aborted) setSearching(false)
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [q, publicId])

  const patterns: HighlightPatterns | null = useMemo(() => buildHighlightPatterns(results?.terms ?? []), [results])

  // Dibuka dari hasil pencarian tanpa nomor halaman → langsung ke kecocokan pertama.
  useEffect(() => {
    if (!initialJumpRef.current || !results || !sizesReady) return
    initialJumpRef.current = false
    const first = results.pages[0]?.page
    if (first) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lompatan sekali ke hasil pertama
      setHitIndex(0)
      goToPage(first, true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, sizesReady])

  function goToHit(index: number) {
    if (!results?.pages.length) return
    const n = results.pages.length
    const next = ((index % n) + n) % n
    setHitIndex(next)
    goToPage(results.pages[next].page, true)
  }

  function onSearchKey(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault()
      setTab("pencarian")
      goToHit(event.shiftKey ? hitIndex - 1 : hitIndex + 1)
    }
  }

  function commitPageDraft() {
    const n = Number(pageDraft)
    setPageDraft(null)
    if (Number.isInteger(n) && n >= 1) goToPage(n)
  }

  async function copyCitation() {
    const accessed = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    try {
      await navigator.clipboard.writeText(`${citation} Diakses ${accessed}.`)
      toast.success("Sitasi disalin.")
    } catch {
      toast.error("Sitasi tidak dapat disalin di perangkat ini.")
    }
  }

  const visiblePages = useMemo(() => {
    const out: number[] = []
    if (!targetW) return out
    const from = view.top - OVERSCAN
    const to = view.top + view.height + OVERSCAN
    for (let i = 0; i < layout.tops.length; i++) {
      if (layout.tops[i] + layout.heights[i] >= from && layout.tops[i] <= to) out.push(i + 1)
    }
    return out
  }, [layout, view, targetW])

  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 768) setSidebarOpen(false)
  }

  const pageNav = (
    <div className="flex items-center gap-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => goToPage(currentPage - 1)}
        disabled={currentPage <= 1}
        aria-label="Halaman sebelumnya"
        className="rounded p-1 hover:bg-white/10 disabled:opacity-40"
      >
        <ChevronLeft className="size-4" />
      </button>
      <span className="flex items-center gap-1 tabular-nums">
        Hal.
        <input
          value={pageDraft ?? String(currentPage)}
          onChange={(e) => setPageDraft(e.target.value.replace(/\D/g, ""))}
          onFocus={(e) => {
            setPageDraft(String(currentPage))
            e.currentTarget.select()
          }}
          onBlur={commitPageDraft}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          inputMode="numeric"
          aria-label="Nomor halaman"
          className="w-9 rounded bg-white/10 px-1 py-0.5 text-center outline-none focus:bg-white/20"
        />
        / {numPages || "–"}
      </span>
      <button
        type="button"
        onClick={() => goToPage(currentPage + 1)}
        disabled={!numPages || currentPage >= numPages}
        aria-label="Halaman berikutnya"
        className="rounded p-1 hover:bg-white/10 disabled:opacity-40"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  )

  const zoomControls = (
    <div className="flex items-center gap-1 text-xs font-medium">
      <button
        type="button"
        onClick={() => zoomStep(-1)}
        disabled={zoom <= ZOOM_STEPS[0]}
        aria-label="Perkecil"
        className="rounded p-1 hover:bg-white/10 disabled:opacity-40"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-10 text-center tabular-nums">{zoom}%</span>
      <button
        type="button"
        onClick={() => zoomStep(1)}
        disabled={zoom >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
        aria-label="Perbesar"
        className="rounded p-1 hover:bg-white/10 disabled:opacity-40"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-background text-foreground">
      {/* Bilah atas */}
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-emerald-800 px-3 py-2 text-white">
        <button
          type="button"
          onClick={() => setSidebarOpen((v) => !v)}
          aria-label="Tampilkan/sembunyikan panel samping"
          aria-expanded={sidebarOpen}
          className="rounded-md p-1.5 hover:bg-white/10"
        >
          <PanelLeft className="size-5" />
        </button>
        <Link
          href={backHref}
          aria-label="Kembali"
          className="inline-flex items-center gap-1.5 rounded-md bg-white p-2 text-sm font-semibold text-emerald-900 hover:bg-white/90 sm:px-3 sm:py-1.5"
        >
          <ArrowLeft className="size-4" />
          <span className="hidden sm:inline">Kembali</span>
        </Link>
        <div className="min-w-0 flex-1 basis-40">
          <h1 title={title} className="flex items-center gap-1.5 truncate text-sm font-bold leading-tight">
            {classificationLabel ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-400 px-1.5 py-px text-[10px] font-bold text-slate-900">
                <Lock className="size-2.5" />
                {classificationLabel}
              </span>
            ) : null}
            <span className="truncate">{title}</span>
          </h1>
          <p title={subtitle} className="hidden truncate text-[11px] leading-tight text-white/75 sm:block">
            {subtitle}
          </p>
        </div>

        <div className="relative order-last w-full sm:order-none sm:w-64 lg:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-white/70" />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setTab("pencarian")
            }}
            onKeyDown={onSearchKey}
            placeholder="Cari dalam dokumen"
            aria-label="Cari dalam dokumen"
            className="h-9 w-full rounded-full bg-white/10 pr-8 pl-8 text-sm text-white outline-none placeholder:text-white/60 focus:bg-white/20"
          />
          {searching ? (
            <Loader2 className="absolute top-1/2 right-2.5 size-4 -translate-y-1/2 animate-spin text-white/70" />
          ) : query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full p-0.5 text-white/70 hover:bg-white/20"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>


        <div className="flex items-center gap-1.5 sm:gap-2">
          <a
            href={downloadUrl}
            aria-label="Unduh PDF"
            className="inline-flex items-center gap-1.5 rounded-md bg-amber-400 p-2 sm:px-3 sm:py-1.5 text-sm font-semibold text-slate-900 hover:bg-amber-300"
          >
            <Download className="size-4" />
            <span className="hidden sm:inline">Unduh PDF</span>
          </a>
          <button
            type="button"
            onClick={copyCitation}
            aria-label="Salin sitasi"
            className="inline-flex items-center gap-1.5 rounded-md border border-white/50 p-2 sm:px-3 sm:py-1.5 text-sm font-semibold hover:bg-white/10"
          >
            <Copy className="size-4" />
            <span className="hidden sm:inline">Salin sitasi</span>
          </button>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Panel samping */}
        {sidebarOpen ? (
          <button
            type="button"
            aria-label="Tutup panel samping"
            onClick={() => setSidebarOpen(false)}
            className="absolute inset-0 z-10 bg-black/40 md:hidden"
          />
        ) : null}
        {sidebarOpen ? (
          <aside className="absolute inset-y-0 left-0 z-20 flex w-80 max-w-[85vw] flex-col border-r bg-background shadow-lg md:static md:shadow-none">
            <div className="grid grid-cols-3 border-b text-xs font-medium" role="tablist">
              {(
                [
                  ["struktur", "Struktur"],
                  ["pencarian", results ? `Pencarian (${results.pages.length})` : "Pencarian"],
                  ["halaman", "Halaman"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={tab === value}
                  onClick={() => setTab(value)}
                  className={cn(
                    "border-b-2 px-2 py-3 transition-colors",
                    tab === value ? "border-emerald-700 text-emerald-700 dark:border-emerald-400 dark:text-emerald-400" : "border-transparent text-muted-foreground hover:bg-muted"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {tab === "struktur" ? (
                <StructurePanel
                  props={props}
                  parts={parts}
                  currentPart={currentPart}
                  outline={outline}
                  pdf={pdf}
                  onGo={(page) => {
                    goToPage(page)
                    closeSidebarOnMobile()
                  }}
                  query={q}
                />
              ) : null}

              {tab === "pencarian" ? (
                <div>
                  {q.length < 2 ? (
                    <p className="p-4 text-sm text-muted-foreground">Ketik minimal 2 huruf di kotak “Cari dalam dokumen”.</p>
                  ) : searching && !results ? (
                    <p className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                      Mencari…
                    </p>
                  ) : results && results.pages.length === 0 ? (
                    <p className="p-4 text-sm text-muted-foreground">“{q}” tidak ditemukan di dokumen ini.</p>
                  ) : results ? (
                    <>
                      <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-background px-3 py-2 text-xs text-muted-foreground">
                        <span>Ditemukan di {results.pages.length} halaman</span>
                        <span className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => goToHit(hitIndex - 1)}
                            aria-label="Hasil sebelumnya"
                            className="rounded border p-0.5 hover:bg-muted"
                          >
                            <ChevronLeft className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => goToHit(hitIndex + 1)}
                            aria-label="Hasil berikutnya"
                            className="rounded border p-0.5 hover:bg-muted"
                          >
                            <ChevronRight className="size-4" />
                          </button>
                        </span>
                      </div>
                      <ul className="divide-y">
                        {results.pages.map((hit, i) => (
                          <li key={hit.page}>
                            <button
                              type="button"
                              onClick={() => {
                                setHitIndex(i)
                                goToPage(hit.page, true)
                                closeSidebarOnMobile()
                              }}
                              className={cn("block w-full px-3 py-2.5 text-left hover:bg-muted", i === hitIndex && "bg-amber-50 dark:bg-amber-950/30")}
                            >
                              <span className="text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">Halaman {hit.page}</span>
                              <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                                {hit.segments.map((s, k) =>
                                  s.hit ? (
                                    <mark key={k} className="rounded-sm bg-yellow-300/70 px-0.5 font-semibold text-foreground dark:bg-yellow-500/40">
                                      {s.text}
                                    </mark>
                                  ) : (
                                    <span key={k}>{s.text}</span>
                                  )
                                )}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : null}
                </div>
              ) : null}

              {tab === "halaman" ? (
                <ul className="divide-y">
                  {Array.from({ length: numPages }, (_, i) => i + 1).map((page) => (
                    <li key={page}>
                      <button
                        type="button"
                        onClick={() => {
                          goToPage(page)
                          closeSidebarOnMobile()
                        }}
                        className={cn(
                          "flex w-full items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-muted",
                          page === currentPage && "bg-muted font-semibold"
                        )}
                      >
                        <span>Halaman {page}</span>
                        <span className="text-muted-foreground tabular-nums">hal. {page}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </aside>
        ) : null}

        {/* Area baca */}
        <div ref={scrollRef} onScroll={handleScroll} className="relative min-w-0 flex-1 overflow-auto bg-muted">
          {status === "loading" ? (
            <div className="flex h-full items-center justify-center">
              <span className="flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm text-muted-foreground shadow">
                <Loader2 className="size-4 animate-spin" />
                Memuat dokumen…
              </span>
            </div>
          ) : null}
          {status === "error" ? (
            <div className="mx-auto mt-16 flex max-w-sm flex-col items-center gap-3 rounded-lg border border-dashed bg-background p-8 text-center text-sm text-muted-foreground">
              <AlertTriangle className="size-6 text-amber-600" />
              Dokumen tidak dapat ditampilkan di perangkat ini.
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
              >
                <ExternalLink className="size-4" />
                Buka di tab baru
              </a>
            </div>
          ) : null}
          {status === "ready" && pdf && targetW > 0 ? (
            <div className="relative mx-auto" style={{ width: targetW, height: layout.total }}>
              {visiblePages.map((page) => (
                <div
                  key={page}
                  className="absolute left-0 overflow-hidden bg-white shadow-sm"
                  style={{ top: layout.tops[page - 1], width: targetW, height: layout.heights[page - 1] }}
                >
                  <ReaderPage
                    pdf={pdf}
                    pageNumber={page}
                    width={targetW}
                    patterns={patterns}
                    focus={focusPage === page}
                    onFocused={() => setFocusPage((f) => (f === page ? null : f))}
                  />
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* Bilah bawah (semua ukuran layar): halaman & zoom */}
      <div className="flex items-center justify-between gap-3 bg-emerald-800 px-4 py-1.5 text-white md:justify-center md:gap-12">
        {pageNav}
        {zoomControls}
      </div>
    </div>
  )
}

// Satu halaman: gambar (canvas) + lapisan teks + sorotan. Hanya dipasang saat
// halaman berada dekat layar; dilepas lagi saat jauh.
function ReaderPage({
  pdf,
  pageNumber,
  width,
  patterns,
  focus,
  onFocused,
}: {
  pdf: PDFDocumentProxy
  pageNumber: number
  width: number
  patterns: HighlightPatterns | null
  focus: boolean
  onFocused: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  // Pola sorotan yang SUDAH diterapkan pada gambar halaman ini.
  const [applied, setApplied] = useState<{ patterns: HighlightPatterns | null } | null>(null)

  useEffect(() => {
    let cancelled = false
    let renderTask: RenderTask | null = null
    async function draw() {
      const pdfjs = await loadPdfjs()
      const page = await pdf.getPage(pageNumber)
      if (cancelled) return
      const base = page.getViewport({ scale: 1 })
      const scale = width / base.width
      const viewport = page.getViewport({ scale })
      const ratio = window.devicePixelRatio || 1

      const canvas = canvasRef.current!
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      renderTask = page.render({
        canvasContext: canvas.getContext("2d")!,
        viewport,
        transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : undefined,
      })

      const container = textRef.current!
      container.replaceChildren()
      container.style.setProperty("--scale-factor", String(scale))
      const textLayer = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container, viewport })
      await Promise.all([renderTask.promise, textLayer.render()])
      if (cancelled) return

      if (patterns) {
        const divs = textLayer.textDivs
        const texts = divs.map((div, i) => textLayer.textContentItemsStr[i] ?? div.textContent ?? "")
        applyHighlights(divs, texts, patterns)
      }
      setApplied({ patterns })
    }
    draw().catch((error) => {
      if (cancelled || (error as { name?: string })?.name === "RenderingCancelledException") return
      console.error(`Gagal merender halaman ${pageNumber}:`, error)
    })
    return () => {
      cancelled = true
      renderTask?.cancel()
    }
  }, [pdf, pageNumber, width, patterns])

  // Gulir ke sorotan pertama setelah halaman tujuan selesai digambar.
  useEffect(() => {
    // Tunggu sampai halaman selesai digambar DENGAN pola kata terbaru.
    if (!focus || !applied || !patterns || applied.patterns !== patterns) return
    const first = textRef.current?.querySelector("mark.hris-hl-first")
    if (first) first.scrollIntoView({ block: "center", behavior: "smooth" })
    onFocused()
  }, [focus, applied, patterns, onFocused])

  return (
    <>
      <canvas ref={canvasRef} className="block" />
      <div ref={textRef} className="hris-pdf-text" />
    </>
  )
}

function StructurePanel({
  props,
  parts,
  currentPart,
  outline,
  pdf,
  onGo,
  query,
}: {
  props: LibraryReaderProps
  parts: LibraryReaderProps["parts"]
  currentPart: number
  outline: OutlineItem[] | null
  pdf: PDFDocumentProxy | null
  onGo: (page: number) => void
  query: string
}) {
  const [infoOpen, setInfoOpen] = useState(false)

  async function resolvePage(item: OutlineItem): Promise<number | null> {
    if (!pdf) return null
    let dest = item.dest
    if (typeof dest === "string") dest = await pdf.getDestination(dest)
    if (!Array.isArray(dest)) return null
    const ref = dest[0]
    if (typeof ref === "number") return ref + 1
    if (ref && typeof ref === "object") return (await pdf.getPageIndex(ref as never)) + 1
    return null
  }

  return (
    <div className="text-sm">
      <button
        type="button"
        onClick={() => setInfoOpen((v) => !v)}
        className="flex w-full items-center justify-between border-b px-3 py-2.5 text-left text-xs font-semibold hover:bg-muted"
      >
        Informasi dokumen
        <ChevronDown className={cn("size-4 transition-transform", infoOpen && "rotate-180")} />
      </button>
      {infoOpen ? (
        <div className="grid gap-2 border-b bg-muted/30 px-3 py-3 text-xs">
          {props.info.map((row) => (
            <div key={row.label}>
              <p className="text-muted-foreground">{row.label}</p>
              <p className="font-medium">{row.value}</p>
            </div>
          ))}
          {props.description ? <p className="whitespace-pre-wrap text-muted-foreground">{props.description}</p> : null}
        </div>
      ) : null}

      {parts.length > 1 ? (
        <div className="border-b px-3 py-3">
          <p className="mb-1.5 text-xs font-semibold">Bagian dokumen</p>
          <div className="flex flex-wrap gap-1.5">
            {parts.map((p) => (
              <Link
                key={p.publicId}
                href={`/pegawai/perpustakaan/${p.publicId}${query ? `?q=${encodeURIComponent(query)}` : ""}`}
                aria-current={p.number === currentPart ? "page" : undefined}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                  p.number === currentPart ? "border-primary bg-primary text-primary-foreground" : "hover:border-primary hover:bg-primary/5"
                )}
              >
                Bagian {p.number}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      {outline === null ? (
        <p className="flex items-center gap-2 p-4 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Membaca daftar isi…
        </p>
      ) : outline.length === 0 ? (
        <p className="p-4 text-xs text-muted-foreground">
          Dokumen ini tidak memiliki daftar isi. Gunakan tab <strong>Halaman</strong> atau kotak pencarian untuk berpindah.
        </p>
      ) : (
        <ul className="py-1">
          {outline.map((item, i) => (
            <OutlineNode key={i} item={item} depth={0} resolvePage={resolvePage} onGo={onGo} />
          ))}
        </ul>
      )}
    </div>
  )
}

function OutlineNode({
  item,
  depth,
  resolvePage,
  onGo,
}: {
  item: OutlineItem
  depth: number
  resolvePage: (item: OutlineItem) => Promise<number | null>
  onGo: (page: number) => void
}) {
  const [open, setOpen] = useState(depth === 0 && item.items.length > 0 && item.items.length <= 12)
  return (
    <li>
      <div className="flex items-start" style={{ paddingLeft: 8 + depth * 14 }}>
        {item.items.length ? (
          <button type="button" onClick={() => setOpen((v) => !v)} aria-label={open ? "Tutup" : "Buka"} className="mt-1.5 rounded p-0.5 hover:bg-muted">
            <ChevronRight className={cn("size-3.5 transition-transform", open && "rotate-90")} />
          </button>
        ) : (
          <span className="w-5 shrink-0" />
        )}
        <button
          type="button"
          onClick={async () => {
            const page = await resolvePage(item)
            if (page) onGo(page)
          }}
          className="min-w-0 flex-1 rounded px-1.5 py-1.5 text-left text-xs leading-5 hover:bg-muted"
        >
          {item.title}
        </button>
      </div>
      {open && item.items.length ? (
        <ul>
          {item.items.map((child, i) => (
            <OutlineNode key={i} item={child} depth={depth + 1} resolvePage={resolvePage} onGo={onGo} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}
