import { NextResponse } from "next/server"

import { isSameOriginRequest } from "@/lib/same-origin"
import { saveAnnouncementAction } from "@/server/actions/announcements"

// Simpan / terbitkan pengumuman (membawa berkas). Route API biasa, bukan Server
// Action — alasannya sama dengan /api/perpustakaan/simpan (firewall di depan
// aplikasi bisa memblokir unggahan multipart Server Action). Otorisasi (hanya
// pengelola Pengumuman) tetap di dalam saveAnnouncementAction.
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
  const result = await saveAnnouncementAction(formData)
  return NextResponse.json(result ?? { success: true }, { headers: { "Cache-Control": "no-store" } })
}
