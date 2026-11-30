import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getDepartmentColleagues } from "@/lib/department-colleagues"
import { tenureYears } from "@/lib/tenure"
import { checkUnpaidLeaveEligibility } from "@/lib/validations/unpaid-leave"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { UnpaidLeaveRequestForm } from "@/components/unpaid-leave-request-form"
import { redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"

export default async function AjukanIzinCutiDiluarTanggunganPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("CUTI_DI_LUAR_TANGGUNGAN")

  const employee = await prisma.employee.findUnique({
    where: { id: session.user.employeeId },
    select: { departmentId: true, startDate: true },
  })
  const colleagues = employee
    ? await getDepartmentColleagues(session.user.employeeId, employee.departmentId)
    : []

  const tenureYearsNow = employee ? tenureYears(employee.startDate, new Date()) : 0
  const eligibility = checkUnpaidLeaveEligibility({ tenureYearsNow })

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Cuti Di Luar Tanggungan Perusahaan" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Cuti Di Luar Tanggungan Perusahaan</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Maksimal 3 bulan, wajib diajukan minimal 1 bulan sebelum tanggal mulai.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="cuti_diluar_tanggungan">
        <UnpaidLeaveRequestForm
          colleagues={colleagues}
          tenureYears={tenureYearsNow}
          eligibility={eligibility}
        />
      </IzinFormWithHistory>
    </div>
  )
}
