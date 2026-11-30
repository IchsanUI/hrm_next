import { NextResponse } from "next/server"

import { isSameOriginRequest } from "@/lib/same-origin"
import { checkLibraryPdfAction } from "@/server/actions/library"

// Pemeriksaan PDF sebelum disimpan (jumlah halaman, halaman scan, batas OCR).
// Sengaja route API biasa, BUKAN Server Action: Cloudflare Managed Ruleset
// "React – Leaking Server Functions" (CVE-2025-55183) memblokir (403) unggahan
// PDF tertentu bila dikirim sebagai Server Action. Otorisasi tetap diperiksa di
// dalam checkLibraryPdfAction (hanya pengelola Perpustakaan).
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Permintaan tidak dikenali." }, { status: 403 })
  }
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Data unggahan tidak terbaca. Coba pilih ulang file-nya." }, { status: 400 })
  }
  const result = await checkLibraryPdfAction(formData)
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } })
}
