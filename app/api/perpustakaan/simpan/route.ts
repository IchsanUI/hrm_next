import { NextResponse } from "next/server"

import { isSameOriginRequest } from "@/lib/same-origin"
import { createLibraryDocumentAction, updateLibraryDocumentAction } from "@/server/actions/library"

// Tambah / ubah dokumen Perpustakaan (membawa file PDF). Route API biasa, bukan
// Server Action — alasannya sama dengan ./periksa. Ada field "publicId" = ubah,
// tidak ada = tambah. Otorisasi & validasi tetap di dalam action-nya.
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Permintaan tidak dikenali." }, { status: 403 })
  }
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Data unggahan tidak terbaca. Coba lagi." }, { status: 400 })
  }
  const publicId = String(formData.get("publicId") ?? "").trim()
  formData.delete("publicId")
  const result = publicId
    ? await updateLibraryDocumentAction(publicId, undefined, formData)
    : await createLibraryDocumentAction(undefined, formData)
  return NextResponse.json(result ?? { success: true }, { headers: { "Cache-Control": "no-store" } })
}
