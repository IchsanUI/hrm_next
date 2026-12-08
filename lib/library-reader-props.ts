import type { LibraryDocument } from "@prisma/client"

import { prisma } from "@/lib/prisma"
import { LIBRARY_CATEGORY_LABEL, LIBRARY_CLASSIFICATION_LABEL, formatFileSize } from "@/lib/library-labels"
import type { LibraryReaderProps } from "@/components/library-reader"

function formatDate(date: Date) {
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" })
}

// Props pembaca dokumen perpustakaan — dipakai halaman pegawai
// (/pegawai/perpustakaan/[id]) dan pratinjau pengelola (/admin/perpustakaan/[id]).
// includeDrafts: pengelola juga melihat bagian dokumen yang belum terbit.
export async function buildLibraryReaderProps(
  doc: LibraryDocument,
  opts: { hal?: string; q?: string; backHref: string; readerBasePath: string; includeDrafts?: boolean }
): Promise<LibraryReaderProps> {
  const page = Number(opts.hal)
  const initialPage = Number.isInteger(page) && page >= 1 && (!doc.pageCount || page <= doc.pageCount) ? page : null
  const query = (opts.q ?? "").trim().slice(0, 200)

  const rootId = doc.partOfId ?? doc.id
  const siblings = await prisma.libraryDocument.findMany({
    where: { OR: [{ id: rootId }, { partOfId: rootId }], ...(opts.includeDrafts ? {} : { isPublished: true }) },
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
    ...(!doc.isPublished ? [{ label: "Status", value: "Draf — belum terbit" }] : []),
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

  return {
    publicId: doc.publicId,
    title: doc.title,
    subtitle,
    fileUrl,
    downloadUrl: `${fileUrl}?download=1`,
    backHref: opts.backHref,
    readerBasePath: opts.readerBasePath,
    citation,
    classificationLabel: doc.classification !== "UMUM" ? LIBRARY_CLASSIFICATION_LABEL[doc.classification] : null,
    description: doc.description,
    info,
    parts,
    currentPart,
    initialPage,
    initialQuery: query,
  }
}
