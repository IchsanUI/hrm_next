import Link from "next/link"
import { redirect } from "next/navigation"
import { AlarmClock, CalendarX2, Clock, FileStack, LogOut, TimerReset } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getIzinDashboardData, type IzinRankRow } from "@/lib/izin-dashboard"
import { Breadcrumb } from "@/components/breadcrumb"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AttendanceDashboardFilters } from "@/components/attendance-dashboard-filters"
import { ColumnSeriesChart, RankList, type RankItem } from "@/components/attendance-charts"

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
const MONTHS_LONG = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]

function hoursLabel(hours: number) {
  const rounded = Math.round(hours * 10) / 10
  return `${rounded.toLocaleString("id-ID")} jam`
}

function breakdownLabel(row: IzinRankRow) {
  return row.breakdown.map((b) => `${b.label} ${b.count}`).join(" · ")
}

export default async function DashboardIzinPage({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string; bagian?: string }>
}) {
  const session = await auth()
  const user = session?.user
  const allowed =
    user?.role === "SUPER_ADMIN" || (user?.role === "HR_ADMIN" && user.menuAccess.includes("approval.dashboard"))
  if (!allowed) redirect("/admin/dashboard")
  const canSeeEmployees = user.role === "SUPER_ADMIN" || user.menuAccess.includes("kepegawaian.pegawai")

  const now = new Date()
  const { bulan, bagian } = await searchParams
  const [by, bm] = (bulan ?? "").split("-").map(Number)
  const selected =
    by && bm >= 1 && bm <= 12 && new Date(by, bm - 1, 1) <= now
      ? new Date(by, bm - 1, 1)
      : new Date(now.getFullYear(), now.getMonth(), 1)
  const year = selected.getFullYear()
  const month = selected.getMonth()
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth()
  const departmentId = Number(bagian) || undefined

  const [data, departments] = await Promise.all([
    getIzinDashboardData({ year, month, departmentId }),
    prisma.department.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ])
  const { totals, top } = data

  const monthOptions = Array.from({ length: 24 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: `${MONTHS_LONG[d.getMonth()]} ${d.getFullYear()}` }
  })
  const monthValue = `${year}-${String(month + 1).padStart(2, "0")}`
  const employeeHref = (publicId: string) => (canSeeEmployees ? `/admin/pegawai/${publicId}/detail` : undefined)
  const toItems = (rows: IzinRankRow[], detail: (r: IzinRankRow) => string | undefined): RankItem[] =>
    rows.map((r) => ({
      key: String(r.employeeId),
      name: r.name,
      sub: r.department,
      count: r.count,
      detail: detail(r) || undefined,
      href: employeeHref(r.publicId),
    }))

  const stats = [
    {
      label: "Total pengajuan",
      value: `${totals.counted}`,
      hint: `${totals.pending} menunggu · ${totals.rejected} ditolak (tidak dihitung)`,
      icon: FileStack,
    },
    { label: "Izin lembur", value: `${totals.lembur} kali`, hint: `${hoursLabel(totals.lemburHours)} aktual`, icon: AlarmClock },
    { label: "Izin terlambat", value: `${totals.terlambat} kali`, hint: "pengajuan surat terlambat", icon: Clock },
    {
      label: "Izin tidak masuk",
      value: `${totals.tidakMasukDays} hari`,
      hint: `hari kerja dari ${totals.tidakMasuk} pengajuan`,
      icon: CalendarX2,
    },
    {
      label: "Pulang cepat / keluar",
      value: `${totals.pulangCepat + totals.meninggalkanKantor} kali`,
      hint: `pulang cepat ${totals.pulangCepat} · keluar kantor ${totals.meninggalkanKantor}`,
      icon: LogOut,
    },
    { label: "Lewat batas waktu", value: `${totals.lateSubmitted} kali`, hint: "diajukan setelah batas jam", icon: TimerReset },
  ]

  const rankCards: { title: string; description: string; color: string; unit: string; empty: string; items: RankItem[] }[] = [
    {
      title: "Paling sering lembur",
      description: "Jumlah izin lembur & total jam aktual.",
      color: "var(--chart-3)",
      unit: "kali",
      empty: "Tidak ada izin lembur bulan ini.",
      items: toItems(top.lembur, (r) => (r.hours ? hoursLabel(r.hours) : "jam aktual belum diisi")),
    },
    {
      title: "Paling sering izin terlambat",
      description: "Jumlah pengajuan surat terlambat.",
      color: "var(--chart-2)",
      unit: "kali",
      empty: "Tidak ada izin terlambat bulan ini.",
      items: toItems(top.terlambat, () => undefined),
    },
    {
      title: "Paling sering izin tidak masuk",
      description: "Sakit, cuti tahunan, dispensasi, cuti di luar tanggungan.",
      color: "var(--chart-5)",
      unit: "kali",
      empty: "Tidak ada izin tidak masuk bulan ini.",
      items: toItems(top.tidakMasuk, (r) => `${r.days} hari kerja · ${breakdownLabel(r)}`),
    },
    {
      title: "Paling sering pulang cepat",
      description: "Jumlah izin pulang cepat.",
      color: "var(--chart-7)",
      unit: "kali",
      empty: "Tidak ada izin pulang cepat bulan ini.",
      items: toItems(top.pulangCepat, () => undefined),
    },
    {
      title: "Paling sering meninggalkan kantor",
      description: "Izin keluar kantor, urusan pribadi & dinas.",
      color: "var(--chart-8)",
      unit: "kali",
      empty: "Tidak ada izin meninggalkan kantor bulan ini.",
      items: toItems(top.meninggalkanKantor, breakdownLabel),
    },
    {
      title: "Paling sering lupa absen",
      description: "Jumlah Izin Tidak Absen (lalai presensi).",
      color: "var(--chart-6)",
      unit: "kali",
      empty: "Tidak ada izin tidak absen bulan ini.",
      items: toItems(top.tidakAbsen, () => undefined),
    },
  ]

  return (
    <div>
      <Breadcrumb items={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Izin" }, { label: "Dashboard Izin" }]} />
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold sm:text-2xl">Dashboard Izin</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Siapa yang paling sering lembur, izin terlambat, dan izin tidak masuk, dari data pengajuan izin.
          </p>
        </div>
        <AttendanceDashboardFilters
          month={monthValue}
          department={departmentId ? String(departmentId) : ""}
          months={monthOptions}
          departments={departments.map((d) => ({ value: String(d.id), label: d.name }))}
        />
      </div>

      {/* ── Ringkasan bulan ─────────────────────────────────── */}
      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          {MONTHS_LONG[month]} {year}
          {isCurrentMonth ? " · sampai hari ini" : ""}
        </h2>
        <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stats.map((s) => (
            <Card key={s.label} className="py-0">
              <CardContent className="px-4 py-3.5">
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <s.icon className="size-3.5" />
                  {s.label}
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</p>
                <p className="truncate text-xs text-muted-foreground" title={s.hint}>
                  {s.hint}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {rankCards.map((c) => (
            <Card key={c.title}>
              <CardHeader className="border-b">
                <CardTitle>{c.title}</CardTitle>
                <CardDescription>{c.description}</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <RankList color={c.color} unit={c.unit} emptyMessage={c.empty} items={c.items} />
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ── Komposisi ───────────────────────────────────────── */}
      <section className="mb-8">
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
          Komposisi · {MONTHS_LONG[month]} {year}
        </h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Per jenis izin</CardTitle>
              <CardDescription>Jumlah pengajuan menurut jenisnya.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <RankList
                color="var(--chart-1)"
                unit="kali"
                limit={10}
                emptyMessage="Belum ada pengajuan izin bulan ini."
                items={data.byType.map((t) => ({
                  key: t.label,
                  name: t.label,
                  sub: "",
                  count: t.count,
                  detail: t.days ? `${t.days} hari kerja` : undefined,
                }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Per bagian</CardTitle>
              <CardDescription>Jumlah pengajuan & pegawai yang mengajukan.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <RankList
                color="var(--chart-1)"
                unit="kali"
                limit={10}
                emptyMessage="Belum ada pengajuan izin bulan ini."
                items={data.byDepartment.map((d) => ({
                  key: d.name,
                  name: d.name,
                  sub: "",
                  count: d.count,
                  detail: `${d.employees} pegawai`,
                }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Sering lewat batas waktu</CardTitle>
              <CardDescription>Izin harian yang diajukan setelah batas jam.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <RankList
                color="var(--chart-4)"
                unit="kali"
                emptyMessage="Tidak ada pengajuan lewat batas bulan ini."
                items={toItems(top.lateSubmitted, breakdownLabel)}
              />
            </CardContent>
          </Card>
        </div>
      </section>

      {/* ── Tren 12 bulan ───────────────────────────────────── */}
      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted-foreground uppercase">Tren 12 bulan</h2>
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Izin lembur per bulan</CardTitle>
              <CardDescription>Jumlah izin lembur seluruh pegawai.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <ColumnSeriesChart
                color="var(--chart-3)"
                emptyMessage="Tidak ada izin lembur dalam 12 bulan."
                rows={data.trend.map((t) => ({
                  label: MONTHS[t.month],
                  title: `${MONTHS_LONG[t.month]} ${t.year}`,
                  value: t.lembur,
                  display: `${t.lembur} kali · ${hoursLabel(t.lemburHours)} aktual`,
                }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Izin terlambat per bulan</CardTitle>
              <CardDescription>Jumlah surat terlambat seluruh pegawai.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <ColumnSeriesChart
                color="var(--chart-2)"
                emptyMessage="Tidak ada izin terlambat dalam 12 bulan."
                rows={data.trend.map((t) => ({
                  label: MONTHS[t.month],
                  title: `${MONTHS_LONG[t.month]} ${t.year}`,
                  value: t.terlambat,
                  display: `${t.terlambat} kali`,
                }))}
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="border-b">
              <CardTitle>Hari tidak masuk per bulan</CardTitle>
              <CardDescription>Hari kerja tertutup izin tidak masuk.</CardDescription>
            </CardHeader>
            <CardContent className="pt-2">
              <ColumnSeriesChart
                color="var(--chart-5)"
                emptyMessage="Tidak ada izin tidak masuk dalam 12 bulan."
                rows={data.trend.map((t) => ({
                  label: MONTHS[t.month],
                  title: `${MONTHS_LONG[t.month]} ${t.year}`,
                  value: t.tidakMasukDays,
                  display: `${t.tidakMasukDays} hari kerja`,
                }))}
              />
            </CardContent>
          </Card>
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Pengajuan yang ditolak tidak dihitung. Cuti panjang (cuti besar, bersalin, haji/umroh) tidak masuk peringkat
          &ldquo;tidak masuk&rdquo;, hanya di komposisi per jenis. Rincian per pengajuan ada di{" "}
          <Link href="/admin/izin/monitoring" className="text-primary hover:underline">
            Monitoring Izin
          </Link>
          .
        </p>
      </section>
    </div>
  )
}
