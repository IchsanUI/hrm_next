import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { LIBRARY_CATEGORY_LABEL, LIBRARY_CLASSIFICATION_LABEL, formatFileSize } from "@/lib/library-labels"
import { canReadLibraryDocument, getLibraryViewer } from "@/lib/library-access"
import { LibraryReader } from "@/components/library-reader"

function formatDate(date: Date) {
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })
}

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
  const { hal, q: rawQuery } = await searchParams
  const doc = await prisma.libraryDocument.findUnique({ where: { publicId } })
  if (!doc || !doc.isPublished) {
    notFound()
  }

  // Klasifikasi: dokumen Terbatas/Rahasia yang bukan hak pembaca dijawab 404.
  const viewer = await getLibraryViewer(session.user)
  if (!(await canReadLibraryDocument(viewer, doc))) {
    notFound()
  }

  const page = Number(hal)
  const initialPage = Number.isInteger(page) && page >= 1 && (!doc.pageCount || page <= doc.pageCount) ? page : null
  const query = (rawQuery ?? "").trim().slice(0, 200)

  // Bagian dokumen: semua bagian dari dokumen utama yang sama.
  const rootId = doc.partOfId ?? doc.id
  const siblings = await prisma.libraryDocument.findMany({
    where: { OR: [{ id: rootId }, { partOfId: rootId }], isPublished: true },
    select: { publicId: true, partNumber: true, partOfId: true },
  })
  const parts = siblings
    .map((s) => ({ publicId: s.publicId, number: s.partOfId ? (s.partNumber ?? 0) : 1 }))
    .sort((a, b) => a.number - b.number)
  const currentPart = doc.partOfId ? (doc.partNumber ?? 1) : 1

  const fileUrl = `/api/perpustakaan/${doc.publicId}/file`
  const partLabel = parts.length > 1 ? `Bagian ${currentPart} dari ${parts.length}` : null
  const subtitle = [
    LIBRARY_CATEGORY_LABEL[doc.category],
    doc.documentNumber,
    partLabel,
    doc.effectiveDate ? `Berlaku ${formatDate(doc.effectiveDate)}` : null,
  ]
    .filter(Boolean)
    .join(" — ")

  const info = [
    { label: "Kategori", value: LIBRARY_CATEGORY_LABEL[doc.category] },
    ...(doc.documentNumber ? [{ label: "Nomor", value: doc.documentNumber }] : []),
    ...(doc.effectiveDate ? [{ label: "Tanggal berlaku", value: formatDate(doc.effectiveDate) }] : []),
    ...(doc.classification !== "UMUM" ? [{ label: "Klasifikasi", value: LIBRARY_CLASSIFICATION_LABEL[doc.classification] }] : []),
    { label: "Ukuran", value: `${doc.pageCount ? `${doc.pageCount} halaman · ` : ""}${formatFileSize(doc.sizeBytes)}` },
  ]

  const citation = [
    doc.title + (partLabel ? ` (${partLabel})` : "") + ".",
    doc.documentNumber ? `${doc.documentNumber}.` : null,
    doc.effectiveDate ? `Berlaku ${formatDate(doc.effectiveDate)}.` : null,
    "Perpustakaan Perumda BPR Bank Gresik.",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <LibraryReader
      // key: pindah Bagian / dokumen memuat ulang pembaca dari awal.
      key={doc.publicId}
      publicId={doc.publicId}
      title={doc.title}
      subtitle={subtitle}
      fileUrl={fileUrl}
      downloadUrl={`${fileUrl}?download=1`}
      backHref="/pegawai/perpustakaan"
      citation={citation}
      classificationLabel={doc.classification !== "UMUM" ? LIBRARY_CLASSIFICATION_LABEL[doc.classification] : null}
      description={doc.description}
      info={info}
      parts={parts}
      currentPart={currentPart}
      initialPage={initialPage}
      initialQuery={query}
    />
  )
}
