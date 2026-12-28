"use client"

import { useState, useTransition, type ReactNode } from "react"
import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { Eye, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { deleteOvertimeRequestAction } from "@/server/actions/overtime"
import { deleteOfficeExitRequestAction } from "@/server/actions/office-exit"
import { deleteEarlyLeaveRequestAction } from "@/server/actions/early-leave"
import { deleteLateArrivalRequestAction } from "@/server/actions/late-arrival"
import { deleteSickLeaveRequestAction } from "@/server/actions/sick-leave"
import { deleteCutiRequestAction } from "@/server/actions/cuti"
import { deleteMaternityLeaveRequestAction } from "@/server/actions/maternity-leave"
import { deleteSpecialLeaveRequestAction } from "@/server/actions/special-leave"
import { deleteDispensationRequestAction } from "@/server/actions/dispensation"
import { deleteCutiBesarRequestAction } from "@/server/actions/cuti-besar"
import { deleteUnpaidLeaveRequestAction } from "@/server/actions/unpaid-leave"
import { deleteOffSiteAttendanceRequestAction } from "@/server/actions/off-site-attendance"
import { deleteAttendanceStatementRequestAction } from "@/server/actions/attendance-statement"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { DataTable } from "@/components/data-table"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  STATUS_LABEL,
  STATUS_VARIANT,
  izinStatusLabel,
  izinStatusVariant,
  IZIN_DETAIL_SEGMENT,
  type IzinHistoryRow,
} from "@/lib/izin-monitoring-constants"

// Re-export supaya import lama dari file ini (components/izin-monitoring-table.tsx,
// app/*/riwayat-izin/page.tsx, dll) tetap jalan tanpa diubah satu-satu — tapi
// definisi aslinya sekarang di lib/izin-monitoring-constants.ts (bukan "use
// client") supaya AMAN diimpor dari server juga, mis. lib/reports/izin-monitoring-report.ts.
export type { IzinHistoryRow }
export { STATUS_LABEL, STATUS_VARIANT, izinStatusLabel, izinStatusVariant }

const DETAIL_SEGMENT = IZIN_DETAIL_SEGMENT

const DELETE_ACTION: Record<
  IzinHistoryRow["kind"],
  (id: number) => Promise<void>
> = {
  lembur: deleteOvertimeRequestAction,
  meninggalkan_kantor: deleteOfficeExitRequestAction,
  pulang_cepat: deleteEarlyLeaveRequestAction,
  terlambat: deleteLateArrivalRequestAction,
  sakit: deleteSickLeaveRequestAction,
  cuti: deleteCutiRequestAction,
  cuti_bersalin: deleteMaternityLeaveRequestAction,
  cuti_khusus: deleteSpecialLeaveRequestAction,
  dispensasi: deleteDispensationRequestAction,
  cuti_besar: deleteCutiBesarRequestAction,
  cuti_diluar_tanggungan: deleteUnpaidLeaveRequestAction,
  absen_luar_kantor: deleteOffSiteAttendanceRequestAction,
  tidak_absen: deleteAttendanceStatementRequestAction,
}

function detailHref(basePath: string, row: IzinHistoryRow) {
  return `${basePath}/riwayat-izin/${DETAIL_SEGMENT[row.kind]}${row.publicId}`
}

function stepLabelClassName(label: string) {
  if (label === "Selesai") return "text-sm font-medium text-emerald-600 dark:text-emerald-400"
  if (label === "Menunggu Tahap 2" || label === "Menunggu Pengganti Baru" || label === "Belum Konfirmasi")
    return "text-sm text-amber-600 dark:text-amber-400"
  return "text-sm text-muted-foreground"
}

function buildColumns(
  basePath: string,
  onDeleteClick: (row: IzinHistoryRow) => void
): ColumnDef<IzinHistoryRow, unknown>[] {
  return [
    {
      accessorKey: "type",
      header: "Jenis Izin",
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{row.original.type}</span>
          {row.original.lateSubmitted ? (
            <Badge
              variant="outline"
              className="border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
            >
              Terlambat Diajukan
            </Badge>
          ) : null}
        </div>
      ),
    },
    { accessorKey: "date", header: "Tanggal" },
    {
      accessorKey: "summary",
      header: "Keterangan",
      cell: ({ row }) => (
        <p className="max-w-[280px] truncate" title={row.original.summary}>
          {row.original.summary}
        </p>
      ),
    },
    {
      accessorKey: "stepLabel",
      header: "Step",
      cell: ({ row }) => (
        <span className={stepLabelClassName(row.original.stepLabel)}>
          {row.original.stepLabel}
        </span>
      ),
    },
    {
      id: "status",
      header: "Status",
      accessorFn: (row) => izinStatusLabel(row.kind, row.status, row.pendingSecondaryStep),
      cell: ({ row }) => (
        <Badge
          variant={izinStatusVariant(
            row.original.kind,
            row.original.status,
            row.original.pendingSecondaryStep
          )}
        >
          {izinStatusLabel(row.original.kind, row.original.status, row.original.pendingSecondaryStep)}
        </Badge>
      ),
    },
    {
      id: "actions",
      header: "Aksi",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            render={<Link href={detailHref(basePath, row.original)} />}
            nativeButton={false}
          >
            <Eye className="size-3.5" />
            Detail
          </Button>
          {row.original.canDelete ? (
            <Button
              variant="destructive"
              size="icon-sm"
              aria-label="Hapus"
              title="Hapus"
              onClick={() => onDeleteClick(row.original)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>
      ),
    },
  ]
}

// Tampilan kartu untuk HP (DataTable renderMobileCard) — isi sama dengan
// kolom tabel, tanpa perlu geser ke samping.
function IzinHistoryCard({
  row,
  basePath,
  onDeleteClick,
}: {
  row: IzinHistoryRow
  basePath: string
  onDeleteClick: (row: IzinHistoryRow) => void
}) {
  return (
    <div className="grid gap-2 rounded-md border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium leading-tight">{row.type}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{row.date}</p>
        </div>
        <Badge variant={izinStatusVariant(row.kind, row.status, row.pendingSecondaryStep)} className="shrink-0">
          {izinStatusLabel(row.kind, row.status, row.pendingSecondaryStep)}
        </Badge>
      </div>
      {row.lateSubmitted ? (
        <Badge
          variant="outline"
          className="w-fit border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
        >
          Terlambat Diajukan
        </Badge>
      ) : null}
      {row.summary ? <p className="line-clamp-2 text-sm text-muted-foreground">{row.summary}</p> : null}
      <div className="flex items-center justify-between gap-2 border-t pt-2">
        <span className={stepLabelClassName(row.stepLabel).replace("text-sm", "text-xs")}>{row.stepLabel}</span>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" render={<Link href={detailHref(basePath, row)} />} nativeButton={false}>
            <Eye className="size-3.5" />
            Detail
          </Button>
          {row.canDelete ? (
            <Button
              variant="destructive"
              size="icon-sm"
              aria-label="Hapus"
              title="Hapus"
              onClick={() => onDeleteClick(row)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function RiwayatIzinContent({
  izinRequests,
  basePath,
  filters,
}: {
  izinRequests: IzinHistoryRow[]
  basePath: "/admin" | "/pegawai"
  filters?: ReactNode
}) {
  const [deleting, setDeleting] = useState<IzinHistoryRow | null>(null)
  const [isPending, startTransition] = useTransition()

  return (
    <div>
      <h1 className="mb-1 text-2xl font-semibold">Riwayat Izin</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Daftar pengajuan izin, cuti, dan sakit yang pernah Anda ajukan.
      </p>

      <DataTable
        columns={buildColumns(basePath, setDeleting)}
        data={izinRequests}
        searchPlaceholder="Cari riwayat izin..."
        emptyMessage="Belum ada pengajuan izin."
        toolbarEnd={filters}
        renderMobileCard={(row) => <IzinHistoryCard row={row} basePath={basePath} onDeleteClick={setDeleting} />}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus pengajuan izin?</AlertDialogTitle>
            <AlertDialogDescription>
              Pengajuan yang belum ada approver-nya menyetujui bisa dihapus.
              Tindakan ini tidak bisa dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              onClick={() => {
                if (deleting === null) return
                const target = deleting
                startTransition(async () => {
                  try {
                    await DELETE_ACTION[target.kind](target.id)
                    toast.success("Pengajuan izin berhasil dihapus.")
                  } catch (e) {
                    toast.error(
                      e instanceof Error ? e.message : "Gagal menghapus pengajuan."
                    )
                  } finally {
                    setDeleting(null)
                  }
                })
              }}
            >
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
