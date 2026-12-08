import type { ReactNode } from "react"
import { FileText, Download } from "lucide-react"

import { cn } from "@/lib/utils"
import {
  ANNOUNCEMENT_CATEGORY_LABEL,
  ANNOUNCEMENT_CATEGORY_STYLE,
  type AnnouncementCategoryValue,
} from "@/lib/announcement-labels"

// Isi pengumuman = teks biasa dengan format ringan: baris kosong memisahkan
// paragraf, "- " membuat daftar, **tebal**, dan alamat https:// otomatis menjadi
// tautan. Dirender sebagai elemen React (tidak pernah HTML mentah) sehingga aman.
const INLINE = /(\*\*[^*\n]+\*\*|https?:\/\/[^\s<>"')]+)/g

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={i}>{part.slice(2, -2)}</strong>
    }
    if (/^https?:\/\//.test(part)) {
      return (
        <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="break-all text-primary underline">
          {part}
        </a>
      )
    }
    return part
  })
}

export function AnnouncementBody({ body, className }: { body: string; className?: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  let para: string[] = []
  const flushList = () => {
    if (!list.length) return
    blocks.push(
      <ul key={`ul${blocks.length}`} className="ml-5 list-disc space-y-0.5">
        {list.map((item, i) => (
          <li key={i}>{inline(item)}</li>
        ))}
      </ul>
    )
    list = []
  }
  const flushPara = () => {
    if (!para.length) return
    blocks.push(
      <p key={`p${blocks.length}`} className="whitespace-pre-line">
        {inline(para.join("\n"))}
      </p>
    )
    para = []
  }
  for (const raw of body.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      flushList()
      flushPara()
    } else if (/^[-*]\s+/.test(line)) {
      flushPara()
      list.push(line.replace(/^[-*]\s+/, ""))
    } else {
      flushList()
      para.push(line)
    }
  }
  flushList()
  flushPara()
  return <div className={cn("grid gap-3 text-sm leading-relaxed", className)}>{blocks}</div>
}

export function AnnouncementCategoryBadge({ category }: { category: AnnouncementCategoryValue }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium",
        ANNOUNCEMENT_CATEGORY_STYLE[category]
      )}
    >
      {ANNOUNCEMENT_CATEGORY_LABEL[category]}
    </span>
  )
}

export type AnnouncementAttachmentView = {
  id: number
  kind: "PDF" | "GAMBAR"
  originalName: string
  sizeBytes: number
}

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`
}

// Gambar tampil langsung; PDF sebagai daftar berkas yang dapat dibuka/diunduh.
export function AnnouncementAttachments({ attachments }: { attachments: AnnouncementAttachmentView[] }) {
  if (attachments.length === 0) return null
  const images = attachments.filter((a) => a.kind === "GAMBAR")
  const pdfs = attachments.filter((a) => a.kind === "PDF")
  return (
    <div className="grid gap-3">
      {images.length ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {images.map((a) => (
            <a
              key={a.id}
              href={`/api/pengumuman/berkas/${a.id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-xl border bg-muted/30 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- berkas internal berotorisasi, tidak lewat next/image */}
              <img src={`/api/pengumuman/berkas/${a.id}`} alt={a.originalName} className="max-h-64 w-full object-contain p-2" />
            </a>
          ))}
        </div>
      ) : null}
      {pdfs.length ? (
        <ul className="grid gap-1.5">
          {pdfs.map((a) => (
            <li key={a.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
              <FileText className="size-4 shrink-0 text-muted-foreground" />
              <a
                href={`/api/pengumuman/berkas/${a.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 flex-1 truncate font-medium hover:underline"
              >
                {a.originalName}
              </a>
              <span className="shrink-0 text-xs text-muted-foreground">{formatSize(a.sizeBytes)}</span>
              <a
                href={`/api/pengumuman/berkas/${a.id}?download=1`}
                aria-label={`Unduh ${a.originalName}`}
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <Download className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
