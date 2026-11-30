import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { getIzinTypeBlockReason, getLateSubmissionContext, redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { EarlyLeaveRequestForm } from "@/components/early-leave-request-form"

export default async function AjukanIzinPulangCepatPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("IZIN_PULANG_CEPAT")

  const disabledReason = await getIzinTypeBlockReason("IZIN_PULANG_CEPAT", session.user.employeeId)

  const late = await getLateSubmissionContext("IZIN_PULANG_CEPAT")

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Izin Pulang Cepat" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Izin Pulang Cepat</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Isi rencana pulang cepat sebelum Anda meninggalkan kantor.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="pulang_cepat">
        <EarlyLeaveRequestForm disabledReason={disabledReason} late={late} />
      </IzinFormWithHistory>
    </div>
  )
}
