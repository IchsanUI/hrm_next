import { getIzinHistoryRows } from "@/lib/izin-history"
import { IZIN_MONITORING_KIND_OPTIONS, type IzinHistoryRow } from "@/lib/izin-monitoring-constants"
import { IzinHistoryPanel } from "@/components/izin-history-panel"

// Tata letak halaman Ajukan Izin: form di kiri, riwayat jenis izin yang sama
// di kanan (di bawah form pada layar kecil).
export async function IzinFormWithHistory({
  employeeId,
  kind,
  children,
}: {
  employeeId: number
  kind: IzinHistoryRow["kind"]
  children: React.ReactNode
}) {
  const rows = await getIzinHistoryRows(employeeId, { kind })
  const label = IZIN_MONITORING_KIND_OPTIONS.find((o) => o.value === kind)?.label ?? "Izin"
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
      <div className="min-w-0">{children}</div>
      <IzinHistoryPanel kindLabel={label} rows={rows} />
    </div>
  )
}
