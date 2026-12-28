import Link from "next/link"
import { redirect } from "next/navigation"
import { AlertTriangle, FileBadge, Map as MapIcon, Settings2 } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canManageHrLetterSettings, canManageSkk, getConfiguredSigner, getHrLetterSettings, parseSnapshot } from "@/lib/hr-letter"
import { Breadcrumb } from "@/components/breadcrumb"
import { HrLetterManager, type HrLetterRow } from "@/components/hr-letter-manager"

// Administrasi SDM — Tahap 1: Surat Keterangan Kerja (docs/prd-hr-administration.md).
export default async function HrAdministrationPage({ searchParams }: { searchParams: Promise<{ surat?: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!canManageSkk(user)) redirect("/admin/dashboard")
  const { surat } = await searchParams

  const settings = await getHrLetterSettings()
  const [letters, employees, signer] = await Promise.all([
    prisma.hrLetter.findMany({
      where: { type: "SKK" },
      orderBy: { createdAt: "desc" },
      take: 500,
      include: {
        employee: {
          select: { fullName: true, employeeNumber: true, position: { select: { name: true } }, department: { select: { name: true } } },
        },
      },
    }),
    prisma.employee.findMany({
      where: { isActive: true, isDeleted: false },
      select: { publicId: true, fullName: true, employeeNumber: true },
      orderBy: { fullName: "asc" },
    }),
    getConfiguredSigner(settings),
  ])

  const rows: HrLetterRow[] = letters.map((l) => {
    const snap = parseSnapshot(l.snapshot)
    return {
      publicId: l.publicId,
      status: l.status,
      language: l.language,
      purposeText: l.purposeText,
      note: l.note,
      employeeName: snap?.fullName ?? l.employee.fullName,
      employeeNumber: snap?.employeeNumber ?? l.employee.employeeNumber,
      position: snap?.position ?? l.employee.position.name,
      department: snap?.department ?? l.employee.department.name,
      letterNumber: l.letterNumber,
      createdAt: l.createdAt.toISOString(),
      issuedAt: l.issuedAt?.toISOString() ?? null,
      validUntil: l.validUntil?.toISOString().slice(0, 10) ?? null,
      createdByHr: l.createdByHr,
      rejectReason: l.rejectReason,
      cancelReason: l.cancelReason,
      signerName: l.signerName,
    }
  })

  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const stats = [
    { label: "Menunggu Diproses", value: rows.filter((r) => r.status === "MENUNGGU").length },
    { label: "Menunggu Tanda Tangan", value: rows.filter((r) => r.status === "MENUNGGU_TTD").length },
    { label: "Terbit Bulan Ini", value: letters.filter((l) => l.status === "TERBIT" && l.issuedAt && l.issuedAt >= monthStart).length },
    { label: "Total Terbit", value: letters.filter((l) => l.letterNumber).length },
  ]
  const canSettings = canManageHrLetterSettings(user)

  return (
    <div>
      <Breadcrumb items={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Administrasi SDM" }, { label: "Surat Keterangan Kerja" }]} />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <FileBadge className="size-5" />
          </span>
          <div>
            <h1 className="text-xl font-semibold sm:text-2xl">Surat Keterangan Kerja</h1>
            <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
              Proses pengajuan SKK dari pegawai atau buat langsung. Surat terbit bernomor otomatis dengan QR verifikasi.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/hr-administration/rencana"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium shadow-xs transition-colors hover:bg-muted"
          >
            <MapIcon className="size-4" />
            Rencana Modul
          </Link>
          {canSettings ? (
            <Link
              href="/admin/hr-administration/pengaturan"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium shadow-xs transition-colors hover:bg-muted"
            >
              <Settings2 className="size-4" />
              Pengaturan
            </Link>
          ) : null}
        </div>
      </div>

      {!signer ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <div>
            <p className="font-medium">Penandatangan SKK belum diatur</p>
            <p className="text-muted-foreground">
              Surat belum bisa diterbitkan sebelum penandatangan dipilih.{" "}
              {canSettings ? (
                <Link href="/admin/hr-administration/pengaturan" className="font-medium text-primary underline-offset-2 hover:underline">
                  Atur sekarang
                </Link>
              ) : (
                "Hubungi admin yang memegang Pengaturan Administrasi SDM."
              )}
            </p>
          </div>
        </div>
      ) : !signer.hasSignature ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border bg-muted/40 px-4 py-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            {signer.name} belum mengunggah tanda tangan di data pegawai. Surat tetap terbit dengan keterangan &quot;Ditandatangani secara
            elektronik&quot; dan QR verifikasi.
          </p>
        </div>
      ) : null}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-xl border bg-card px-4 py-3 shadow-xs">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      <HrLetterManager
        rows={rows}
        employees={employees.map((e) => ({ value: e.publicId, label: `${e.fullName} (${e.employeeNumber})` }))}
        approvalMode={settings.approvalMode}
        signerName={signer?.name ?? null}
        highlight={surat ?? null}
      />
    </div>
  )
}
