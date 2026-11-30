"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { Download, Landmark, Loader2, Maximize2, Moon, Sun, ZoomIn, ZoomOut } from "lucide-react"
import { toast } from "sonner"

import type { OrgTreeNode } from "@/lib/org-tree"
import { getLevelInfo } from "@/components/org-chart-tree"
import { Button } from "@/components/ui/button"

// Bagan struktur organisasi (atas → bawah) digambar sebagai SVG murni dengan
// palet warna TETAP (Terang atau Gelap, dipilih pengguna) — sengaja tidak
// memakai token CSS tema, supaya hasil unduhan PNG/JPEG identik dengan yang
// tampil di layar. Font memakai keluarga sistem (Arial/Helvetica) karena web
// font tidak ikut termuat saat SVG dirender ke canvas untuk diekspor.

const NODE_W = 204
const H_GAP = 18
const V_GAP = 46
const PAD = 40
const HEADER_H = 112
const LEGEND_H = 40
const LABEL_LINE_H = 9.5
const NAME_LINE_H = 15
const FONT = "Arial, Helvetica, sans-serif"

type ChartTheme = "terang" | "gelap" | "resmi"

// Warna label per tingkat: Pihak Luar merah, Direksi biru, selebihnya kuning
// (mengikuti bagan resmi SK Direksi). `on` = warna teks di atas label.
const TIER = {
  "Pihak Luar": { bg: "#c8102e", on: "#ffffff" },
  Direksi: { bg: "#2563eb", on: "#ffffff" },
  Manager: { bg: "#ffd60a", on: "#1a1a1a" },
  Supervisor: { bg: "#ffd60a", on: "#1a1a1a" },
  Staff: { bg: "#ffd60a", on: "#1a1a1a" },
} as const

const PALETTE = {
  terang: {
    bg: "#ffffff",
    nodeFill: "#ffffff",
    nodeStroke: "#cbd5e1",
    name: "#0f172a",
    text: "#334155",
    muted: "#64748b",
    edge: "#64748b",
    coordination: "#ca8a04",
    title: "#0f172a",
    subtitle: "#475569",
    legendFill: "#f1f5f9",
    legendText: "#0f172a",
  },
  gelap: {
    bg: "#0b1120",
    nodeFill: "#151e32",
    nodeStroke: "#2a3550",
    name: "#f1f5f9",
    text: "#cbd5e1",
    muted: "#94a3b8",
    edge: "#64748b",
    coordination: "#facc15",
    title: "#f8fafc",
    subtitle: "#94a3b8",
    legendFill: "#151e32",
    legendText: "#f1f5f9",
  },
  // Gaya bagan resmi: latar biru tua, kotak putih, garis putih.
  resmi: {
    bg: "#0c1275",
    nodeFill: "#ffffff",
    nodeStroke: "#ffffff",
    name: "#0c1275",
    text: "#1e293b",
    muted: "#475569",
    edge: "#ffffff",
    coordination: "#ffd60a",
    title: "#ffffff",
    subtitle: "#c7d2fe",
    legendFill: "#1a22a0",
    legendText: "#ffffff",
  },
} as const

type Palette = (typeof PALETTE)[ChartTheme]
const LEVELS = ["Pihak Luar", "Direksi", "Manager", "Supervisor", "Staff"] as const
const tier = (level: string) => TIER[level as keyof typeof TIER] ?? TIER.Staff
const THEME_KEY = "hris:org-chart-theme"
const THEMES: { value: ChartTheme; label: string; icon: typeof Sun }[] = [
  { value: "terang", label: "Terang", icon: Sun },
  { value: "gelap", label: "Gelap", icon: Moon },
  { value: "resmi", label: "Resmi", icon: Landmark },
]

type Placed = { node: OrgTreeNode; x: number; y: number; w: number; h: number; level: string; labelLines: string[]; nameLines: string[] }
type Edge = { from: Placed; to: Placed }

// Pegawai berjabatan sama dan sama-sama tanpa bawahan di bawah induk yang sama
// digabung dalam satu kotak (mis. beberapa "AO Pusat"), seperti bagan resmi.
function groupLeafSiblings(nodes: OrgTreeNode[]): OrgTreeNode[] {
  const walked = nodes.map((n) => ({ ...n, children: groupLeafSiblings(n.children) }))
  const leaves = new Map<string, OrgTreeNode[]>()
  for (const n of walked) {
    if (n.kind === "employee" && n.children.length === 0) {
      const list = leaves.get(n.positionName) ?? []
      list.push(n)
      leaves.set(n.positionName, list)
    }
  }
  const merged = new Set<string>()
  const result: OrgTreeNode[] = []
  for (const n of walked) {
    const group = n.kind === "employee" && n.children.length === 0 ? leaves.get(n.positionName) : undefined
    if (!group || group.length < 2) {
      result.push(n)
      continue
    }
    if (merged.has(n.positionName)) continue
    merged.add(n.positionName)
    const sorted = [...group].sort((x, y) => x.fullName.localeCompare(y.fullName))
    result.push({ ...sorted[0], key: `g-${sorted[0].key}`, fullName: "", members: sorted.map((m) => m.fullName), isHead: false })
  }
  return result
}

function measure(n: OrgTreeNode, level: string) {
  const labelLines = wrap(n.positionName.toUpperCase(), 36, 2)
  const nameLines = n.members ? n.members : n.fullName ? wrap(n.fullName, 24, 2) : []
  const labelH = 9 + labelLines.length * LABEL_LINE_H
  const nameH = nameLines.length ? 12 + nameLines.length * NAME_LINE_H : 26 // kotak kosong = jabatan belum terisi
  return { labelLines, nameLines, w: NODE_W, h: Math.max(44, labelH + nameH), level }
}

// Tata letak pohon: lebar subtree = max(lebar kotak, total lebar anak + jarak);
// induk di tengah anak-anaknya. Tinggi tiap baris = kotak tertinggi di kedalaman itu.
function layout(roots: OrgTreeNode[]) {
  const grouped = groupLeafSiblings(roots)
  const widthCache = new Map<string, number>()
  function subtreeWidth(n: OrgTreeNode): number {
    const cached = widthCache.get(n.key)
    if (cached !== undefined) return cached
    const childrenWidth =
      n.children.length === 0 ? 0 : n.children.reduce((sum, c) => sum + subtreeWidth(c), 0) + H_GAP * (n.children.length - 1)
    const w = Math.max(NODE_W, childrenWidth)
    widthCache.set(n.key, w)
    return w
  }

  const rowHeight: number[] = []
  const metrics = new Map<string, ReturnType<typeof measure>>()
  function collect(n: OrgTreeNode, depth: number) {
    const m = measure(n, getLevelInfo(n.positionName, n.kind).label)
    metrics.set(n.key, m)
    rowHeight[depth] = Math.max(rowHeight[depth] ?? 0, m.h)
    n.children.forEach((c) => collect(c, depth + 1))
  }
  grouped.forEach((r) => collect(r, 0))
  const rowTop: number[] = []
  let y = HEADER_H
  rowHeight.forEach((h, d) => {
    rowTop[d] = y
    y += h + V_GAP
  })

  const placed: Placed[] = []
  const edges: Edge[] = []

  function place(n: OrgTreeNode, left: number, depth: number, parent: Placed | null) {
    const w = subtreeWidth(n)
    const m = metrics.get(n.key)!
    const p: Placed = { node: n, x: left + (w - NODE_W) / 2, y: rowTop[depth], ...m }
    placed.push(p)
    if (parent) edges.push({ from: parent, to: p })
    const childrenWidth = n.children.reduce((sum, c) => sum + subtreeWidth(c), 0) + H_GAP * Math.max(0, n.children.length - 1)
    let cursor = left + (w - childrenWidth) / 2
    for (const c of n.children) {
      place(c, cursor, depth + 1, p)
      cursor += subtreeWidth(c) + H_GAP
    }
  }

  let cursor = PAD
  for (const r of grouped) {
    place(r, cursor, 0, null)
    cursor += subtreeWidth(r) + H_GAP * 2
  }

  const width = Math.max(cursor - H_GAP * 2 + PAD, 900)
  const height = y - V_GAP + LEGEND_H + PAD
  return { placed, edges, width, height }
}

// Potong teks per baris berdasarkan perkiraan lebar karakter (SVG tidak
// membungkus teks otomatis).
function wrap(text: string, maxChars: number, maxLines: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let current = ""
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length <= maxChars) {
      current = next
      continue
    }
    if (current) lines.push(current)
    current = word
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && current) lines.push(current)
  if (lines.length > maxLines) lines.length = maxLines
  const used = lines.join(" ").length
  if (used < text.length && lines.length > 0) {
    const last = lines[lines.length - 1]
    lines[lines.length - 1] = `${last.slice(0, Math.max(0, maxChars - 1)).trimEnd()}…`
  }
  return lines
}

function NodeBox({ p, palette }: { p: Placed; palette: Palette }) {
  const t = tier(p.level)
  const labelH = 9 + p.labelLines.length * LABEL_LINE_H
  const multi = !!p.node.members
  return (
    <g transform={`translate(${p.x}, ${p.y})`}>
      <title>
        {[p.node.members ? p.node.members.join(", ") : p.node.fullName || "(Jabatan kosong)", p.node.positionName, p.node.departmentName]
          .filter(Boolean)
          .join("\n")}
      </title>
      <defs>
        <clipPath id={`org-node-${p.node.key}`}>
          <rect width={p.w} height={p.h} rx={6} />
        </clipPath>
      </defs>
      <g clipPath={`url(#org-node-${p.node.key})`}>
        <rect width={p.w} height={p.h} fill={palette.nodeFill} />
        {/* Label jabatan berwarna di atas nama, seperti bagan resmi. */}
        <rect width={p.w} height={labelH} fill={t.bg} />
      </g>
      <rect width={p.w} height={p.h} rx={6} fill="none" stroke={palette.nodeStroke} strokeWidth={1} />
      {p.labelLines.map((line, i) => (
        <text
          key={i}
          x={p.w / 2}
          y={11 + i * LABEL_LINE_H}
          textAnchor="middle"
          fontSize={7.5}
          fontWeight={700}
          fill={t.on}
          fontFamily={FONT}
        >
          {line}
        </text>
      ))}
      {p.nameLines.map((line, i) => (
        <text
          key={i}
          x={p.w / 2}
          y={labelH + 17 + i * NAME_LINE_H}
          textAnchor="middle"
          fontSize={multi ? 10.5 : 12}
          fontWeight={700}
          fill={palette.name}
          fontFamily={FONT}
        >
          {line}
        </text>
      ))}
    </g>
  )
}

function slug(s: string) {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "")
}

export function OrgChartDiagram({ roots, title }: { roots: OrgTreeNode[]; title: string }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [zoom, setZoom] = useState(1)
  const [theme, setTheme] = useState<ChartTheme>("terang")
  const palette = PALETTE[theme]
  // Tema awal: pilihan terakhir pengguna, atau mengikuti tema aplikasi.
  useEffect(() => {
    const saved = window.localStorage.getItem(THEME_KEY)
    const initial: ChartTheme =
      saved === "gelap" || saved === "terang" || saved === "resmi"
        ? saved
        : document.documentElement.classList.contains("dark")
          ? "gelap"
          : "terang"
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca preferensi browser sekali saat mount
    setTheme(initial)
  }, [])
  function changeTheme(next: ChartTheme) {
    setTheme(next)
    window.localStorage.setItem(THEME_KEY, next)
  }
  const [exporting, setExporting] = useState<null | "png" | "jpeg">(null)
  const { placed, edges, width, height } = useMemo(() => layout(roots), [roots])
  // Pasangan node untuk garis koordinasi (pihak luar → node tujuan).
  const coordinationLines = useMemo(() => {
    const byKey = new Map<string, Placed>()
    for (const p of placed) {
      byKey.set(p.node.key, p)
      if (p.node.key.startsWith("g-")) byKey.set(p.node.key.slice(2), p)
    }
    return placed.flatMap((p) => {
      const target = p.node.coordinationTargetKey ? byKey.get(p.node.coordinationTargetKey) : undefined
      return target && target !== p ? [{ from: p, to: target }] : []
    })
  }, [placed])
  const dateLabel = useMemo(
    () => new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }),
    []
  )

  async function download(format: "png" | "jpeg") {
    const svg = svgRef.current
    if (!svg) return
    setExporting(format)
    try {
      const xml = new XMLSerializer().serializeToString(svg)
      const url = URL.createObjectURL(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }))
      const img = new Image()
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error("Gagal merender bagan."))
        img.src = url
      })
      // Resolusi 2x supaya tetap tajam saat dicetak/di-zoom; dibatasi agar
      // tidak melewati batas ukuran canvas browser.
      const scale = Math.min(2, 16000 / Math.max(width, height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      const ctx = canvas.getContext("2d")
      if (!ctx) throw new Error("Canvas tidak tersedia.")
      ctx.fillStyle = palette.bg
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(url)

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, format === "png" ? "image/png" : "image/jpeg", 0.95)
      )
      if (!blob) throw new Error("Gagal membuat file gambar.")
      const a = document.createElement("a")
      a.href = URL.createObjectURL(blob)
      a.download = `Struktur-Organisasi-${slug(new Date().toISOString().slice(0, 10))}.${format === "png" ? "png" : "jpg"}`
      a.click()
      URL.revokeObjectURL(a.href)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal mengunduh bagan.")
    } finally {
      setExporting(null)
    }
  }

  if (roots.length === 0) {
    return <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">Belum ada data struktur.</p>
  }

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => setZoom((z) => Math.max(0.3, +(z - 0.1).toFixed(1)))} aria-label="Perkecil">
            <ZoomOut className="size-4" />
          </Button>
          <span className="w-12 text-center text-xs tabular-nums text-muted-foreground">{Math.round(zoom * 100)}%</span>
          <Button variant="outline" size="icon-sm" onClick={() => setZoom((z) => Math.min(2, +(z + 0.1).toFixed(1)))} aria-label="Perbesar">
            <ZoomIn className="size-4" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setZoom(1)}>
            <Maximize2 className="size-3.5" />
            100%
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-md border p-0.5" role="radiogroup" aria-label="Tema bagan">
            {THEMES.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={theme === value}
                onClick={() => changeTheme(value)}
                className={
                  theme === value
                    ? "inline-flex items-center gap-1 rounded bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground"
                    : "inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-muted-foreground hover:bg-muted"
                }
              >
                <Icon className="size-3.5" />
                {label}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => download("png")} disabled={exporting !== null}>
            {exporting === "png" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            Unduh PNG
          </Button>
          <Button variant="outline" size="sm" onClick={() => download("jpeg")} disabled={exporting !== null}>
            {exporting === "jpeg" ? <Loader2 className="size-3.5 animate-spin" /> : <Download className="size-3.5" />}
            Unduh JPEG
          </Button>
        </div>
      </div>

      <div className="max-h-[75vh] overflow-auto rounded-xl border" style={{ background: palette.bg }}>
        <div style={{ width: width * zoom, height: height * zoom }}>
          <svg
            ref={svgRef}
            xmlns="http://www.w3.org/2000/svg"
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            style={{ transform: `scale(${zoom})`, transformOrigin: "0 0", display: "block" }}
            role="img"
            aria-label={`Bagan struktur organisasi ${title}`}
          >
            <rect width={width} height={height} fill={palette.bg} />

            {/* Judul */}
            <text x={width / 2} y={38} textAnchor="middle" fontSize={15} letterSpacing={3} fill={palette.subtitle} fontFamily={FONT}>
              STRUKTUR ORGANISASI
            </text>
            <text x={width / 2} y={74} textAnchor="middle" fontSize={30} fontWeight={800} fill={palette.title} fontFamily={FONT}>
              {title.toUpperCase()}
            </text>
            <text x={width / 2} y={96} textAnchor="middle" fontSize={11} fill={palette.subtitle} fontFamily={FONT}>
              Last update : {dateLabel}
            </text>

            {/* Keterangan garis */}
            <g transform={`translate(${width - PAD - 210}, 20)`}>
              <rect width={210} height={66} rx={6} fill={palette.legendFill} stroke={palette.nodeStroke} strokeWidth={0.5} />
              <text x={12} y={18} fontSize={9} fontWeight={700} fill={palette.legendText} fontFamily={FONT}>
                KETERANGAN :
              </text>
              <line x1={12} y1={34} x2={62} y2={34} stroke={palette.coordination} strokeWidth={2} strokeDasharray="4 5" strokeLinecap="round" />
              <text x={72} y={37} fontSize={9} fontWeight={700} fill={palette.legendText} fontFamily={FONT}>
                GARIS KOORDINASI
              </text>
              <line x1={12} y1={52} x2={62} y2={52} stroke={palette.edge} strokeWidth={2} />
              <text x={72} y={55} fontSize={9} fontWeight={700} fill={palette.legendText} fontFamily={FONT}>
                GARIS STRUKTURAL
              </text>
            </g>

            {/* Garis siku induk → anak */}
            <g fill="none" stroke={palette.edge} strokeWidth={1.8}>
              {edges.map((e) => {
                const x1 = e.from.x + e.from.w / 2
                const y1 = e.from.y + e.from.h
                const x2 = e.to.x + e.to.w / 2
                const y2 = e.to.y
                const midY = y1 + V_GAP / 2
                return <path key={`${e.from.node.key}-${e.to.node.key}`} d={`M${x1} ${y1} V${midY} H${x2} V${y2}`} />
              })}
            </g>

            {/* Garis koordinasi (putus-putus) — lajur di sisi kiri semua kotak yang dilewati */}
            <g fill="none" stroke={palette.coordination} strokeWidth={2} strokeDasharray="3 6" strokeLinecap="round">
              {coordinationLines.map((c, i) => {
                const top = Math.min(c.from.y, c.to.y)
                const bottom = Math.max(c.from.y + c.from.h, c.to.y + c.to.h)
                const leftmost = Math.min(
                  ...placed.filter((p) => p.y + p.h >= top && p.y <= bottom).map((p) => p.x),
                  c.from.x,
                  c.to.x
                )
                const lane = Math.max(8, leftmost - 18 - i * 8)
                const y1 = c.from.y + c.from.h / 2
                const y2 = c.to.y + c.to.h / 2
                return <path key={`${c.from.node.key}>${c.to.node.key}`} d={`M${c.from.x} ${y1} H${lane} V${y2} H${c.to.x}`} />
              })}
            </g>

            {placed.map((p) => (
              <NodeBox key={p.node.key} p={p} palette={palette} />
            ))}

            {/* Legenda warna tingkat */}
            <g transform={`translate(${PAD}, ${height - PAD})`}>
              {LEVELS.filter((label) => label !== "Supervisor" && label !== "Staff" && (label !== "Pihak Luar" || placed.some((p) => p.node.kind === "external"))).map((label, i) => (
                <g key={label} transform={`translate(${i * 130}, 0)`}>
                  <rect y={-9} width={12} height={12} rx={3} fill={tier(label).bg} />
                  <text x={18} y={1} fontSize={11} fill={palette.subtitle} fontFamily={FONT}>
                    {label === "Manager" ? "Manager & staf" : label}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Bagan disusun dari atasan langsung tiap pegawai (Data Pegawai → Atasan) ditambah pihak di luar kepegawaian
        (label merah). Pegawai berjabatan sama tanpa bawahan digabung dalam satu kotak. Kotak tanpa nama adalah
        jabatan yang belum terisi. Unduhan mengikuti tema yang dipilih.
      </p>
    </div>
  )
}
