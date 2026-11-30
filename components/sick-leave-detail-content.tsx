import Link from "next/link"
import {
  CheckCircle2,
  ChevronLeft,
  Clock,
  FileText,
  RotateCcw,
  User,
  Users,
  XCircle,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ApprovalTimeline, type ApprovalStepRow } from "@/components/approval-timeline"
import { SickLeaveCertificateUpload } from "@/components/sick-leave-certificate-upload"
import { SickLeaveResubmitForm } from "@/components/sick-leave-resubmit-form"
import { FileAttachmentPreview } from "@/components/file-attachment-preview"

export type SickLeaveDetailData = {
  id: number
  publicId: string
  applicant: string
  startDate: string
  endDate: string
  reason: string
  substituteEmployeeName: string | null
  medicalCertificateUrl: string | null
  medicalCertificateUploadedAt: string | null
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "REVISI"
  rejectionReason: string | null
  lateSubmissionReason?: string | null
  approvedAt: string | null
  createdAt: string
  isOwner: boolean
  steps: ApprovalStepRow[]
}

export type SickLeaveDetailBasePath = "/admin" | "/pegawai"

const STATUS_LABEL: Record<SickLeaveDetailData["status"], string> = {
  PENDING_APPROVAL: "Menunggu Approval",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  REVISI: "Menunggu Revisi",
}

const STATUS_VARIANT: Record<
  SickLeaveDetailData["status"],
  "default" | "secondary" | "destructive" | "outline"
> = {
  PENDING_APPROVAL: "secondary",
  APPROVED: "default",
  REJECTED: "destructive",
  REVISI: "secondary",
}

// Warna datar (bukan gradasi) per status, dipakai buat header kartu.
const STATUS_HEADER_STYLE: Record<
  SickLeaveDetailData["status"],
  { header: string; icon: string; Icon: typeof Clock }
> = {
  PENDING_APPROVAL: {
    header: "bg-amber-50 dark:bg-amber-500/10",
    icon: "bg-amber-500",
    Icon: Clock,
  },
  APPROVED: {
    header: "bg-emerald-50 dark:bg-emerald-500/10",
    icon: "bg-emerald-600",
    Icon: CheckCircle2,
  },
  REJECTED: {
    header: "bg-red-50 dark:bg-red-500/10",
    icon: "bg-red-600",
    Icon: XCircle,
  },
  REVISI: {
    header: "bg-amber-50 dark:bg-amber-500/10",
    icon: "bg-amber-500",
    Icon: RotateCcw,
  },
}

function Field({
  icon: Icon,
  label,
  value,
}: {
  icon?: typeof Clock
  label: string
  value: string
}) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {Icon ? <Icon className="size-3.5" /> : null}
        {label}
      </p>
      <p className="mt-0.5 text-sm font-medium break-words">{value}</p>
    </div>
  )
}

export function SickLeaveDetailContent({
  data,
  basePath,
  substituteColleagues,
}: {
  data: SickLeaveDetailData
  basePath: SickLeaveDetailBasePath
  substituteColleagues: { id: number; fullName: string; position: { name: string } }[]
}) {
  const headerStyle = STATUS_HEADER_STYLE[data.status]
  const HeaderIcon = headerStyle.Icon
  const visibleSteps = data.steps
    .filter((step) => step.status !== "SKIPPED")
    .map((step, index) => ({ ...step, order: index + 1 }))

  return (
    <div className="grid gap-4">
      <Link
        href={`${basePath}/riwayat-izin`}
        className="inline-flex w-fit items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        <ChevronLeft className="size-4" />
        Kembali ke daftar
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid gap-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader
              className={cn(
                "-mt-(--card-spacing) flex items-start justify-between gap-2 rounded-t-xl border-b py-4",
                headerStyle.header
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "flex size-9 shrink-0 items-center justify-center rounded-full text-white",
                    headerStyle.icon
                  )}
                >
                  <HeaderIcon className="size-4.5" />
                </span>
                <div>
                  <CardTitle>Detail Izin Sakit</CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Pengajuan {data.publicId}
                  </p>
                </div>
              </div>
              <Badge variant={STATUS_VARIANT[data.status]}>{STATUS_LABEL[data.status]}</Badge>
            </CardHeader>

            <CardContent className="grid gap-x-6 gap-y-4 pt-4 sm:grid-cols-2">
              <Field icon={User} label="Pemohon" value={data.applicant} />
              <Field
                icon={FileText}
                label="Tanggal Izin"
                value={`${data.startDate} — ${data.endDate}`}
              />
              {data.substituteEmployeeName ? (
                <Field icon={Users} label="Pegawai Pengganti" value={data.substituteEmployeeName} />
              ) : null}
              <Field icon={FileText} label="Diajukan" value={data.createdAt} />
              <div className="sm:col-span-2">
                <Field icon={FileText} label="Alasan/Deskripsi Sakit" value={data.reason} />
              </div>
            </CardContent>

            {data.lateSubmissionReason ? (
              <CardContent className="border-t pt-4">
                <div className="border-l-2 border-amber-500 pl-3">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Diajukan Terlambat — alasan pegawai</p>
                  <p className="mt-0.5 text-sm">{data.lateSubmissionReason}</p>
                </div>
              </CardContent>
            ) : null}
            {data.status === "REJECTED" && data.rejectionReason ? (
              <CardContent className="border-t pt-4">
                <div className="border-l-2 border-destructive pl-3">
                  <p className="text-xs text-muted-foreground">Alasan Ditolak</p>
                  <p className="mt-0.5 text-sm">{data.rejectionReason}</p>
                </div>
              </CardContent>
            ) : null}

            {data.status === "REVISI" ? (
              <CardContent className="border-t pt-4">
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-500/20 dark:bg-amber-500/10">
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-300">
                    Pegawai pengganti sebelumnya tidak bersedia
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800/80 dark:text-amber-300/70">
                    Lihat catatan di Progres Alur Approval untuk alasannya. Silakan pilih
                    pengganti baru di bawah — pengajuan akan lanjut dari step ini juga,
                    tidak perlu mulai dari awal.
                  </p>
                  {data.isOwner ? (
                    <div className="mt-3">
                      <SickLeaveResubmitForm
                        requestId={data.id}
                        colleagues={substituteColleagues}
                      />
                    </div>
                  ) : null}
                </div>
              </CardContent>
            ) : null}

            <CardContent className="border-t pt-4">
              {data.medicalCertificateUrl ? (
                <div>
                  <p className="text-xs text-muted-foreground">Surat Keterangan Sakit/Dokter</p>
                  <FileAttachmentPreview url={data.medicalCertificateUrl} label="Lihat Surat" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Diunggah {data.medicalCertificateUploadedAt}
                  </p>
                </div>
              ) : data.isOwner ? (
                <div className="grid gap-2">
                  <p className="text-sm text-muted-foreground">
                    Surat Keterangan Sakit/Dokter belum diunggah — ini wajib dilengkapi,
                    tapi tidak menghalangi proses approval.
                  </p>
                  <SickLeaveCertificateUpload requestId={data.id} />
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Surat Keterangan Sakit/Dokter belum diunggah pemohon.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Progres Alur Approval</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="lg:sticky lg:top-6">
              <ApprovalTimeline
                steps={visibleSteps}
                submittedAt={data.createdAt}
                finalStatus={
                  data.status === "REJECTED"
                    ? "REJECTED"
                    : data.status === "APPROVED"
                      ? "APPROVED"
                      : "PENDING"
                }
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
