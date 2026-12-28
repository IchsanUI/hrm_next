import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getDepartmentColleagues } from "@/lib/department-colleagues"
import { tenureYears, checkCutiBesarEligibility } from "@/lib/validations/cuti-besar"
import { Breadcrumb } from "@/components/breadcrumb"
import { IzinFormWithHistory } from "@/components/izin-form-with-history"
import { CutiBesarRequestForm } from "@/components/cuti-besar-request-form"
import { redirectIfIzinTypeInactive } from "@/lib/izin-type-settings"

export default async function AjukanIzinCutiBesarPage() {
  const session = await auth()
  if (!session?.user.employeeId) {
    redirect("/login")
  }
  await redirectIfIzinTypeInactive("CUTI_BESAR")

  const employee = await prisma.employee.findUnique({
    where: { id: session.user.employeeId },
    select: { departmentId: true, startDate: true, allowCutiBesarException: true, priorCutiBesarCount: true },
  })
  const colleagues = employee
    ? await getDepartmentColleagues(session.user.employeeId, employee.departmentId)
    : []

  const priorRequests = await prisma.cutiBesarRequest.findMany({
    where: {
      employeeId: session.user.employeeId,
      status: { in: ["PENDING_APPROVAL", "REVISI", "APPROVED"] },
    },
    select: { status: true },
  })
  const priorCount = employee?.priorCutiBesarCount ?? 0
  const installmentsUsed = priorRequests.length + priorCount
  const tenureYearsNow = employee ? tenureYears(employee.startDate, new Date()) : 0

  const eligibility = checkCutiBesarEligibility({
    installmentsUsed,
    tenureYearsNow,
    firstInstallmentApproved: priorCount > 0 || priorRequests.some((r) => r.status === "APPROVED"),
    hasException: employee?.allowCutiBesarException ?? false,
  })

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/pegawai/dashboard" },
          { label: "Ajukan Izin", href: "/pegawai/ajukan-izin" },
          { label: "Cuti Besar" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Ajukan Cuti Besar</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Isi tanggal mulai — tanggal selesai dihitung otomatis 1 bulan.
      </p>
      <IzinFormWithHistory employeeId={session.user.employeeId} kind="cuti_besar">
        <CutiBesarRequestForm
          colleagues={colleagues}
          tenureYears={tenureYearsNow}
          installmentsUsed={installmentsUsed}
          eligibility={eligibility}
        />
      </IzinFormWithHistory>
    </div>
  )
}
