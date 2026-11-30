import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { Breadcrumb } from "@/components/breadcrumb"
import { OvertimeDetailContent, type OvertimeDetailData } from "@/components/overtime-detail-content"
import type { ApprovalStepRow } from "@/components/approval-timeline"

function formatDate(date: Date) {
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
}

function formatDateTime(date: Date) {
  return `${formatDate(date)}, ${date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`
}

export default async function AdminRiwayatIzinDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id: publicId } = await params

  const session = await auth()
  const employeeId = session?.user.employeeId
  if (!employeeId) {
    redirect("/admin/dashboard")
  }

  const request = await prisma.overtimeRequest.findUnique({
    where: { publicId },
    include: {
      employee: { select: { fullName: true } },
      approvalSteps: {
        orderBy: { order: "asc" },
        include: { approverEmployee: { select: { fullName: true } } },
      },
      proofs: { orderBy: { id: "asc" } },
    },
  })
  if (!request) {
    notFound()
  }

  const isOwner = request.employeeId === employeeId
  const isApprover = request.approvalSteps.some((s) => s.approverId === employeeId)
  if (!isOwner && !isApprover) {
    notFound()
  }

  const steps: ApprovalStepRow[] = request.approvalSteps.map((s) => ({
    id: s.id,
    order: s.order,
    approverType: s.approverType,
    approverName: s.approverEmployee?.fullName ?? null,
    status: s.status,
    notes: s.notes,
    actedAt: s.actedAt ? formatDateTime(s.actedAt) : null,
  }))

  const data: OvertimeDetailData = {
    id: request.id,
    publicId: request.publicId,
    applicant: request.employee.fullName,
    date: formatDate(request.date),
    task: request.task,
    status: request.status,
    rejectionReason: request.rejectionReason,
    lateSubmissionReason: request.lateSubmissionReason,
    actualStartTime: request.actualStartTime,
    actualEndTime: request.actualEndTime,
    actualHours: request.actualHours,
    resultDescription: request.resultDescription,
    proofUrls: request.proofs.map((p) => p.url),
    completedAt: request.completedAt ? formatDateTime(request.completedAt) : null,
    locationLabel: request.locationLabel,
    locationLat: request.locationLat,
    locationLng: request.locationLng,
    isOwner,
    createdAt: formatDateTime(request.createdAt),
    steps,
  }

  return (
    <div className="grid gap-6">
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Riwayat Izin", href: "/admin/riwayat-izin" },
          { label: `Lembur ${request.publicId}` },
        ]}
      />
      <OvertimeDetailContent data={data} basePath="/admin" />
    </div>
  )
}
