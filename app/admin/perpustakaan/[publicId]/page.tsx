import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { buildLibraryReaderProps } from "@/lib/library-reader-props"
import { LibraryReader } from "@/components/library-reader"

// Pratinjau dokumen untuk pengelola perpustakaan — pembaca yang sama dengan
// pegawai (struktur, pencarian teks/OCR, sorotan), termasuk dokumen draf.
export default async function PratinjauDokumenPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>
  searchParams: Promise<{ hal?: string; q?: string }>
}) {
  const session = await auth()
  const user = session?.user
  const allowed =
    user?.role === "SUPER_ADMIN" || (user?.role === "HR_ADMIN" && user.menuAccess.includes("perpustakaan.kelola"))
  if (!allowed) {
    redirect("/admin/dashboard")
  }

  const { publicId } = await params
  const { hal, q } = await searchParams
  const doc = await prisma.libraryDocument.findUnique({ where: { publicId } })
  if (!doc) {
    notFound()
  }

  const props = await buildLibraryReaderProps(doc, {
    hal,
    q,
    backHref: "/admin/perpustakaan",
    readerBasePath: "/admin/perpustakaan",
    includeDrafts: true,
  })
  return <LibraryReader key={doc.publicId} {...props} />
}
