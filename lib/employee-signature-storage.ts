import { mkdir, writeFile } from "fs/promises"
import path from "path"

import sharp from "sharp"

// Simpan gambar tanda tangan / paraf pegawai (PNG transparan, ≤ 400×200) ke
// public/uploads/ttd | paraf — format & lokasi SAMA dengan unggahan admin
// (server/actions/employee-photo.ts) supaya semua tempat pemakai
// Employee.signatureUrl / initialsUrl (dokumen izin, memo klaim, dossier)
// tidak perlu diubah. Dipakai gambar-sendiri pegawai di Update Mandiri.
// SENGAJA di lib/, BUKAN di file "use server" (lihat employee-photo-storage.ts).
export type SignatureKind = "signature" | "initials"

const MAX_BYTES = 2 * 1024 * 1024
const MIN_INK_SIZE_PX = 12 // goresan lebih kecil dari ini dianggap kosong/tidak sengaja

const FOLDER: Record<SignatureKind, string> = { signature: "ttd", initials: "paraf" }

export async function saveEmployeeSignatureImage(
  file: FormDataEntryValue | null,
  employeeId: number,
  kind: SignatureKind
): Promise<{ url: string } | { error: string }> {
  if (!(file instanceof File) || file.size === 0) return { error: "Gambar belum dibuat." }
  if (file.size > MAX_BYTES) return { error: "Ukuran gambar terlalu besar." }

  let output: Buffer
  try {
    const input = Buffer.from(await file.arrayBuffer())
    const meta = await sharp(input).metadata()
    if (meta.format !== "png") return { error: "Format gambar tidak valid." }
    // Gambar yang seluruhnya transparan (belum ada goresan) ditolak — pangkas tepi
    // tidak bereaksi pada gambar kosong, jadi dicek lewat saluran alpha.
    const alpha = await sharp(input).ensureAlpha().extractChannel(3).stats()
    if (alpha.channels[0].max === 0) return { error: "Gambar masih kosong. Gambar dulu di kotak yang tersedia." }
    // Buang tepi kosong, lalu pastikan goresannya cukup besar.
    const trimmed = await sharp(input).ensureAlpha().trim({ threshold: 5 }).toBuffer({ resolveWithObject: true })
    if (trimmed.info.width < MIN_INK_SIZE_PX && trimmed.info.height < MIN_INK_SIZE_PX) {
      return { error: "Gambar masih kosong. Gambar dulu di kotak yang tersedia." }
    }
    output = await sharp(trimmed.data)
      .resize(400, 200, { fit: "inside", withoutEnlargement: true })
      .extend({ top: 6, bottom: 6, left: 6, right: 6, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer()
  } catch {
    return { error: "Gambar kosong atau tidak bisa dibaca. Gambar ulang di kotak yang tersedia." }
  }

  const dir = path.join(process.cwd(), "public", "uploads", FOLDER[kind])
  await mkdir(dir, { recursive: true })
  const fileName = `${employeeId}-${Date.now()}.png`
  await writeFile(path.join(dir, fileName), output)
  return { url: `/uploads/${FOLDER[kind]}/${fileName}` }
}
