import type { Prisma } from "@prisma/client"

import { prisma } from "@/lib/prisma"

// Hak baca dokumen Perpustakaan berdasarkan klasifikasi
// (UMUM / TERBATAS / RAHASIA). Semua jalur baca — daftar, halaman baca,
// unduh file, dan pencarian isi — wajib lewat helper ini.

type SessionUser = {
  role?: string | null
  menuAccess?: string[] | null
  employeeId?: number | null
}

export function isLibraryManager(user: SessionUser | null | undefined) {
  return (
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "HR_ADMIN" && !!user.menuAccess?.includes("perpustakaan.kelola"))
  )
}

export type LibraryViewer = {
  isManager: boolean
  employeeId: number | null
  departmentId: number | null
}

export async function getLibraryViewer(user: SessionUser): Promise<LibraryViewer> {
  const employeeId = user.employeeId ?? null
  let departmentId: number | null = null
  if (employeeId) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { departmentId: true } })
    departmentId = employee?.departmentId ?? null
  }
  return { isManager: isLibraryManager(user), employeeId, departmentId }
}

// Filter Prisma untuk DOKUMEN UTAMA yang boleh dilihat pembaca ini.
export function libraryVisibleWhere(viewer: LibraryViewer): Prisma.LibraryDocumentWhereInput {
  if (viewer.isManager) return {}
  const targets: Prisma.LibraryDocumentAccessWhereInput[] = []
  if (viewer.employeeId) targets.push({ employeeId: viewer.employeeId })
  if (viewer.departmentId) targets.push({ departmentId: viewer.departmentId })
  return {
    OR: [
      { classification: "UMUM" },
      ...(targets.length ? [{ classification: "TERBATAS" as const, access: { some: { OR: targets } } }] : []),
    ],
  }
}

// Id dokumen utama yang boleh dibaca (untuk membatasi pencarian isi).
export async function visibleLibraryRootIds(viewer: LibraryViewer, includeDrafts = false): Promise<number[]> {
  const rows = await prisma.libraryDocument.findMany({
    where: { partOfId: null, ...(includeDrafts && viewer.isManager ? {} : { isPublished: true }), ...libraryVisibleWhere(viewer) },
    select: { id: true },
  })
  return rows.map((r) => r.id)
}

// Boleh membaca dokumen (atau bagiannya) ini? Bagian lanjutan mengikuti
// dokumen utamanya.
export async function canReadLibraryDocument(viewer: LibraryViewer, doc: { id: number; partOfId: number | null }) {
  if (viewer.isManager) return true
  const rootId = doc.partOfId ?? doc.id
  const found = await prisma.libraryDocument.findFirst({
    where: { id: rootId, ...libraryVisibleWhere(viewer) },
    select: { id: true },
  })
  return !!found
}

// Filter pegawai aktif yang menjadi sasaran sebuah dokumen.
export function libraryAudienceWhere(
  classification: "UMUM" | "TERBATAS" | "RAHASIA",
  departmentIds: number[],
  employeeIds: number[]
): Prisma.EmployeeWhereInput | null {
  const base = { isActive: true, isDeleted: false }
  if (classification === "UMUM") return base
  if (classification === "RAHASIA") return null
  const or: Prisma.EmployeeWhereInput[] = []
  if (departmentIds.length) or.push({ departmentId: { in: departmentIds } })
  if (employeeIds.length) or.push({ id: { in: employeeIds } })
  return or.length ? { ...base, OR: or } : null
}
