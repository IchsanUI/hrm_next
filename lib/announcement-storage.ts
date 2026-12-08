import { randomBytes } from "crypto"
import { existsSync } from "fs"
import { mkdir, unlink, writeFile } from "fs/promises"
import path from "path"

import { ANNOUNCEMENT_LIMITS } from "@/lib/announcement-labels"

// Lampiran Pengumuman disimpan di luar public/ — hanya bisa dibuka lewat
// app/api/pengumuman/berkas/[id]/route.ts yang memeriksa hak akses.
export const ANNOUNCEMENT_STORAGE_DIR = path.join(process.cwd(), "storage", "pengumuman")

export type AnnouncementUpload = {
  kind: "PDF" | "GAMBAR"
  buffer: Buffer
  originalName: string
  mimeType: string
  ext: string
}

function detect(buffer: Buffer): { kind: "PDF" | "GAMBAR"; mimeType: string; ext: string } | null {
  if (buffer.subarray(0, 5).toString("latin1") === "%PDF-") return { kind: "PDF", mimeType: "application/pdf", ext: "pdf" }
  if (buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { kind: "GAMBAR", mimeType: "image/png", ext: "png" }
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
    return { kind: "GAMBAR", mimeType: "image/jpeg", ext: "jpg" }
  if (buffer.length > 12 && buffer.subarray(0, 4).toString("latin1") === "RIFF" && buffer.subarray(8, 12).toString("latin1") === "WEBP")
    return { kind: "GAMBAR", mimeType: "image/webp", ext: "webp" }
  return null
}

// Validasi dari ISI berkas (magic bytes), bukan ekstensi/MIME kiriman browser.
export async function readAnnouncementUpload(file: File): Promise<AnnouncementUpload | { error: string }> {
  const label = file.name || "berkas"
  if (file.size === 0) return { error: `Berkas "${label}" kosong.` }
  if (file.size > Math.max(ANNOUNCEMENT_LIMITS.pdfMaxBytes, ANNOUNCEMENT_LIMITS.imageMaxBytes)) {
    return { error: `Berkas "${label}" terlalu besar.` }
  }
  const buffer = Buffer.from(await file.arrayBuffer())
  const info = detect(buffer)
  if (!info) return { error: `Berkas "${label}" harus berformat PDF, PNG, JPG, atau WebP.` }
  if (info.kind === "PDF" && buffer.length > ANNOUNCEMENT_LIMITS.pdfMaxBytes) {
    return { error: `PDF "${label}" maksimal 10 MB.` }
  }
  if (info.kind === "GAMBAR" && buffer.length > ANNOUNCEMENT_LIMITS.imageMaxBytes) {
    return { error: `Gambar "${label}" maksimal 5 MB.` }
  }
  const originalName = label.replace(/[^\w.\- ()]/g, "_").slice(0, 180)
  return { ...info, buffer, originalName }
}

export async function writeAnnouncementFile(upload: AnnouncementUpload) {
  await mkdir(ANNOUNCEMENT_STORAGE_DIR, { recursive: true })
  const storedName = `${Date.now()}-${randomBytes(8).toString("hex")}.${upload.ext}`
  await writeFile(path.join(ANNOUNCEMENT_STORAGE_DIR, storedName), upload.buffer)
  return storedName
}

export function resolveAnnouncementFile(storedName: string): string | null {
  if (!/^[\w-]+\.(pdf|png|jpg|webp)$/.test(storedName)) return null
  const filePath = path.join(ANNOUNCEMENT_STORAGE_DIR, storedName)
  return existsSync(filePath) ? filePath : null
}

export async function deleteAnnouncementFile(storedName: string) {
  const filePath = resolveAnnouncementFile(storedName)
  if (!filePath) return
  try {
    await unlink(filePath)
  } catch {
    // best-effort
  }
}
