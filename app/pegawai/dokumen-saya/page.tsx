import { redirect } from "next/navigation"
import { FolderOpen } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { parseSnapshot } from "@/lib/hr-letter"
import { Breadcrumb } from "@/components/breadcrumb"
import { MyDocuments, type MyLetterRow, type SignRow } from "@/components/my-documents"

// Dokumen Saya — pegawai mengajukan & mengunduh Surat Keterangan Kerja; penandatangan
// (alur HR_THEN_SIGNER) menyetujui surat yang menunggu tanda tangannya.
export default async function DokumenSayaPage() {
  const session = await auth()
  const employeeId = session?.user.employeeId
  if (!employeeId) redirect("/login")

  const [mine, toSign] = await Promise.all([
    prisma.hrLetter.findMany({ where: { employeeId }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.hrLetter.findMany({
      where: { signerEmployeeId: employeeId, status: "MENUNGGU_TTD" },
      orderBy: { processedAt: "asc" },
      include: { employee: { select: { fullName: true, employeeNumber: true, position: { select: { name: true } } } } },
    }),
  ])

  const rows: MyLetterRow[] = mine.map((l) => ({
    publicId: l.publicId,
    status: l.status,
    language: l.language,
    purposeText: l.purposeText,
    letterNumber: l.letterNumber,
    createdAt: l.createdAt.toISOString(),
    issuedAt: l.issuedAt?.toISOString() ?? null,
    validUntil: l.validUntil?.toISOString().slice(0, 10) ?? null,
    rejectReason: l.rejectReason,
    cancelReason: l.cancelReason,
    createdByHr: l.createdByHr,
  }))
  const signRows: SignRow[] = toSign.map((l) => {
    const snap = parseSnapshot(l.snapshot)
    return {
      publicId: l.publicId,
      employeeName: snap?.fullName ?? l.employee.fullName,
      employeeNumber: l.employee.employeeNumber,
      position: l.employee.position.name,
      purposeText: l.purposeText,
      language: l.language,
      processedAt: (l.processedAt ?? l.createdAt).toISOString(),
    }
  })

  return (
    <div className="grid gap-4">
      <Breadcrumb className="mb-0" items={[{ label: "Dashboard", href: "/pegawai/dashboard" }, { label: "Dokumen Saya" }]} />
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <FolderOpen className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Dokumen Saya</h1>
          <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
            Ajukan Surat Keterangan Kerja dan unduh surat yang sudah terbit. Setiap surat bernomor resmi dan dilengkapi QR verifikasi.
          </p>
        </div>
      </div>
      <MyDocuments rows={rows} signRows={signRows} />
    </div>
  )
}
