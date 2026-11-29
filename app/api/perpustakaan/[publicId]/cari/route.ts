import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canReadLibraryDocument, getLibraryViewer } from "@/lib/library-access"
import { searchDocumentPages } from "@/lib/library-search"

// Pencarian di dalam satu dokumen yang sedang dibaca (GET ?q=…). Route
// handler (bukan server action) supaya kotak cari di pembaca tidak kehilangan
// fokus — alasan sama dengan /api/perpustakaan/cari.
export async function GET(request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user) return NextResponse.json({ error: "Sesi berakhir. Silakan masuk kembali." }, { status: 401 })

  const { publicId } = await params
  const doc = await prisma.libraryDocument.findUnique({
    where: { publicId },
    select: { id: true, partOfId: true, isPublished: true },
  })
  const viewer = await getLibraryViewer(user)
  if (!doc || (!doc.isPublished && !viewer.isManager) || !(await canReadLibraryDocument(viewer, doc))) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 })
  }

  const q = (new URL(request.url).searchParams.get("q") ?? "").trim()
  if (q.length < 2) return NextResponse.json({ terms: [], pages: [] })
  const result = await searchDocumentPages(doc.id, q)
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } })
}
