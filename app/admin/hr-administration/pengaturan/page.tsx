import { redirect } from "next/navigation"
import { Settings2 } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canManageHrLetterSettings, getHrLetterSettings } from "@/lib/hr-letter"
import { Breadcrumb } from "@/components/breadcrumb"
import { HrLetterSettingsForm } from "@/components/hr-letter-settings-form"

export default async function HrLetterSettingsPage() {
  const session = await auth()
  if (!canManageHrLetterSettings(session?.user)) redirect("/admin/dashboard")

  const settings = await getHrLetterSettings()
  const employees = await prisma.employee.findMany({
    where: { isActive: true, isDeleted: false },
    select: { id: true, publicId: true, fullName: true, signatureUrl: true, position: { select: { name: true } } },
    orderBy: { fullName: "asc" },
  })
  const signer = employees.find((e) => e.id === settings.signerEmployeeId)

  const defaults = {
    signerEmployeePublicId: signer?.publicId ?? "",
    signerTitle: settings.signerTitle,
    signerTitleEn: settings.signerTitleEn,
    numberFormat: settings.numberFormat,
    validityMonths: settings.validityMonths,
    approvalMode: settings.approvalMode,
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Administrasi SDM", href: "/admin/hr-administration" },
          { label: "Pengaturan" },
        ]}
      />
      <div className="mb-6 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Settings2 className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Pengaturan Administrasi SDM</h1>
          <p className="mt-0.5 max-w-2xl text-sm text-muted-foreground">
            Penandatangan, alur persetujuan, format nomor, dan masa berlaku Surat Keterangan Kerja. Perubahan berlaku untuk surat yang
            terbit setelahnya.
          </p>
        </div>
      </div>
      <HrLetterSettingsForm
        key={JSON.stringify(defaults)}
        defaults={defaults}
        employees={employees.map((e) => ({
          value: e.publicId,
          label: e.fullName,
          position: e.position.name,
          hasSignature: !!e.signatureUrl,
        }))}
      />
    </div>
  )
}
