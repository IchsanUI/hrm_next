import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { FEATURES } from "@/lib/feature-registry"
import { getPendingApprovalCount } from "@/lib/dashboard-stats"
import { Breadcrumb } from "@/components/breadcrumb"
import { FeatureFlagsManager, type FeatureRow } from "@/components/feature-flags-manager"

// Pengaturan Fitur (SuperAdmin) — menonaktifkan fitur pegawai sementara.
// Lihat docs/prd-penonaktifan-fitur.md.
export default async function PengaturanFiturPage() {
  const session = await auth()
  if (session?.user.role !== "SUPER_ADMIN") redirect("/admin/dashboard")

  const [flags, pendingApprovals] = await Promise.all([
    prisma.featureFlag.findMany(),
    getPendingApprovalCount().catch(() => 0),
  ])
  const byKey = new Map(flags.map((f) => [f.key, f]))
  const updaterIds = [...new Set(flags.map((f) => f.updatedByUserId).filter((x): x is number => !!x))]
  const updaters = updaterIds.length
    ? await prisma.user.findMany({ where: { id: { in: updaterIds } }, select: { id: true, username: true } })
    : []
  const updaterName = new Map(updaters.map((u) => [u.id, u.username]))

  const rows: FeatureRow[] = FEATURES.map((def) => {
    const f = byKey.get(def.key)
    const locked = !!f && f.status !== "AKTIF"
    return {
      key: def.key,
      label: def.label,
      path: def.paths[0],
      warning:
        def.key === "approval-center" && pendingApprovals > 0
          ? `${def.warning} Saat ini ada ${pendingApprovals} pengajuan menunggu persetujuan.`
          : (def.warning ?? null),
      status: locked ? (f!.status as "PENGEMBANGAN" | "PEMELIHARAAN") : "AKTIF",
      message: locked ? f!.message : null,
      availableText: locked ? f!.availableText : null,
      activateAt: locked && f!.activateAt ? f!.activateAt.toISOString() : null,
      announce: locked ? f!.announceOnActivate : false,
      announceTitle: locked ? f!.announceTitle : null,
      announceBody: locked ? f!.announceBody : null,
      updatedAt: f ? f.updatedAt.toISOString() : null,
      updatedBy: f?.updatedByUserId ? (updaterName.get(f.updatedByUserId) ?? null) : null,
    }
  })

  return (
    <div className="grid gap-4">
      <Breadcrumb
        className="mb-0"
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Monitoring System", href: "/admin/monitoring-system/dashboard" },
          { label: "Pengaturan Fitur" },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold">Pengaturan Fitur</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          Nonaktifkan fitur pegawai untuk sementara — misalnya masih dalam pengembangan atau sedang diperbaiki. Menunya tetap tampil
          di sidebar pegawai tetapi terkunci. Data tidak berubah, dan SuperAdmin tetap bisa membuka fitur untuk menguji.
        </p>
      </div>
      <FeatureFlagsManager rows={rows} />
    </div>
  )
}
