import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canReadLibraryDocument, getLibraryViewer } from "@/lib/library-access"
import { buildLibraryReaderProps } from "@/lib/library-reader-props"
import { LibraryReader } from "@/components/library-reader"

export default async function BacaDokumenPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>
  searchParams: Promise<{ hal?: string; q?: string }>
}) {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/pegawai/dashboard")
  }

  const { publicId } = await params
  const { hal, q } = await searchParams
  const doc = await prisma.libraryDocument.findUnique({ where: { publicId } })
  if (!doc || !doc.isPublished) {
    notFound()
  }

  // Klasifikasi: dokumen Terbatas/Rahasia yang bukan hak pembaca dijawab 404.
  const viewer = await getLibraryViewer(session.user)
  if (!(await canReadLibraryDocument(viewer, doc))) {
    notFound()
  }

  const props = await buildLibraryReaderProps(doc, {
    hal,
    q,
    backHref: "/pegawai/perpustakaan",
    readerBasePath: "/pegawai/perpustakaan",
  })
  // key: pindah Bagian / dokumen memuat ulang pembaca dari awal.
  return <LibraryReader key={doc.publicId} {...props} />
}
