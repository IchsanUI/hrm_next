import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { getIzinTypeBlockReason, getLateSubmissionContext, redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { OfficeExitRequestForm } from "@/components/office-exit-request-form"

export default async function AjukanIzinMeninggalkanKantorPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("IZIN_MENINGGALKAN_KANTOR")

  const disabledReason = await getIzinTypeBlockReason("IZIN_MENINGGALKAN_KANTOR", session.user.employeeId)

  const late = await getLateSubmissionContext("IZIN_MENINGGALKAN_KANTOR")

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Izin Meninggalkan Kantor" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Izin Meninggalkan Kantor</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Isi rencana keluar kantor sebelum Anda meninggalkan kantor.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="meninggalkan_kantor">
        <OfficeExitRequestForm disabledReason={disabledReason} late={late} />
      </IzinFormWithHistory>
    </div>
  )
}
