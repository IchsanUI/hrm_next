import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getDepartmentColleagues } from "@/lib/department-colleagues"
import { getIzinTypeBlockReason, getLateSubmissionContext, redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { SickLeaveRequestForm } from "@/components/sick-leave-request-form"

export default async function AjukanIzinSakitPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("IZIN_SAKIT")

  const employee = await prisma.employee.findUnique({
    where: { id: session.user.employeeId },
    select: { departmentId: true },
  })
  const colleagues = employee
    ? await getDepartmentColleagues(session.user.employeeId, employee.departmentId)
    : []
  const disabledReason = await getIzinTypeBlockReason("IZIN_SAKIT", session.user.employeeId)
  const late = await getLateSubmissionContext("IZIN_SAKIT")

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Izin Sakit" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Izin Sakit</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Isi tanggal dan alasan sakit Anda.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="sakit">
        <SickLeaveRequestForm colleagues={colleagues} disabledReason={disabledReason} late={late} />
      </IzinFormWithHistory>
    </div>
  )
}
