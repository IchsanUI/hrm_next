import Link from "next/link"
import { Inbox } from "lucide-react"

import { getIzinHistoryRows } from "@/lib/izin-history"
import { IZIN_DETAIL_SEGMENT, izinStatusLabel, izinStatusVariant } from "@/lib/izin-monitoring-constants"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

const MAX_ROWS = 6

// Riwayat izin bulan berjalan di dashboard pegawai: jenis izin, tanggal/isi
// pengajuan, status, dan posisi prosesnya (mis. "Step 1 dari 2"). Menggantikan
// cuplikan Ruang Tim. Server Component (read-only); detail & hapus tetap di
// menu Riwayat Izin.
export async function EmployeeIzinHistoryCard({ employeeId }: { employeeId: number }) {
  const now = new Date()
  const rows = await getIzinHistoryRows(employeeId, {
    startDate: new Date(now.getFullYear(), now.getMonth(), 1),
    endDate: new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999),
  })
  const monthName = now.toLocaleDateString("id-ID", { month: "long", year: "numeric" })
  const visible = rows.slice(0, MAX_ROWS)

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>Riwayat Izin</CardTitle>
          <CardDescription>
            Pengajuan {monthName}
            {rows.length > 0 ? ` · ${rows.length} pengajuan` : ""}
          </CardDescription>
        </div>
        <Link href="/pegawai/riwayat-izin" className="shrink-0 text-xs font-medium text-primary hover:underline">
          Lihat semua
        </Link>
      </CardHeader>
      <CardContent>
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Inbox className="size-5" />
            </span>
            <p className="text-sm font-medium">Belum ada pengajuan bulan ini</p>
            <p className="max-w-xs text-xs text-muted-foreground">
              Pengajuan izin yang Anda kirim beserta prosesnya akan muncul di sini.
            </p>
          </div>
        ) : (
          <div className="divide-y">
            {visible.map((row) => (
              <Link
                key={`${row.kind}-${row.id}`}
                href={`/pegawai/riwayat-izin/${IZIN_DETAIL_SEGMENT[row.kind]}${row.publicId}`}
                className="-mx-1 flex items-start justify-between gap-3 rounded-lg px-1 py-3 transition-colors first:pt-0 last:pb-0 hover:bg-muted/40"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{row.type}</p>
                  <p className="text-xs text-muted-foreground">{row.date}</p>
                  <p className="mt-1 line-clamp-1 text-xs text-muted-foreground" title={row.summary}>
                    {row.summary}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge variant={izinStatusVariant(row.kind, row.status, row.pendingSecondaryStep)}>
                    {izinStatusLabel(row.kind, row.status, row.pendingSecondaryStep)}
                  </Badge>
                  <span className="text-[11px] text-muted-foreground">{row.stepLabel}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
