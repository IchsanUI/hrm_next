import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { getIzinTypeBlockReason, redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { OffSiteAttendanceRequestForm } from "@/components/off-site-attendance-request-form"

export default async function AjukanIzinAbsenLuarKantorPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("IZIN_ABSEN_LUAR_KANTOR")

  const disabledReason = await getIzinTypeBlockReason("IZIN_ABSEN_LUAR_KANTOR", session.user.employeeId)

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Izin Absen Diluar Kantor" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Izin Absen Diluar Kantor</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Isi kalau Anda dinas/bekerja di luar kantor sehingga tidak bisa absen fingerprint.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="absen_luar_kantor">
        <OffSiteAttendanceRequestForm disabledReason={disabledReason} />
      </IzinFormWithHistory>
    </div>
  )
}
