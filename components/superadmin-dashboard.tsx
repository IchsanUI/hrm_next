import Link from "next/link"
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  DatabaseBackup,
  Globe,
  HardDrive,
  Info,
  KeyRound,
  Lock,
  LogIn,
  MessageSquareWarning,
  MonitorSmartphone,
  Network,
  ShieldAlert,
  ShieldCheck,
  UserCog,
  UserRoundX,
  Users,
  XCircle,
} from "lucide-react"

import { prisma } from "@/lib/prisma"
import { cn } from "@/lib/utils"
import { getAccessOverview, getDatabaseHealth } from "@/lib/system-monitoring"
import { getDiskUsage } from "@/lib/storage-monitoring"
import { detectUserAnomalies, getRecentSecurityLogs, type AnomalySeverity } from "@/lib/security-anomalies"
import {
  DORMANT_DAYS,
  RANGES,
  getAccountHealth,
  getSecurityActivity,
  getServerInfo,
  type Count,
  type RangeKey,
} from "@/lib/superadmin-monitoring"
import { RefreshButton } from "@/components/refresh-button"
import { HourlyActivityChart } from "@/components/hourly-activity-chart"

// Dashboard khusus SUPER_ADMIN — murni monitoring sistem & keamanan (log,
// blokir, anomali pengguna, kesehatan akun & server), tanpa data kepegawaian.
// HR Admin akun sistem tetap memakai dashboard ringkasan pegawai.

type Tone = "good" | "warning" | "critical" | "neutral"
const TONE: Record<Tone, string> = {
  good: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  critical: "bg-rose-500/10 text-rose-700 dark:text-rose-400",
  neutral: "bg-primary/10 text-primary",
}
const TEXT_TONE: Record<Tone, string> = {
  good: "text-emerald-700 dark:text-emerald-400",
  warning: "text-amber-700 dark:text-amber-400",
  critical: "text-rose-700 dark:text-rose-400",
  neutral: "text-primary",
}
const SEVERITY: Record<AnomalySeverity, { label: string; tone: Tone; icon: typeof Info }> = {
  critical: { label: "Kritis", tone: "critical", icon: XCircle },
  warning: { label: "Perlu dicek", tone: "warning", icon: AlertTriangle },
  info: { label: "Info", tone: "neutral", icon: Info },
}

const ACTION_STYLE: Record<string, { label: string; tone: Tone }> = {
  LOGIN: { label: "Login", tone: "good" },
  LOGIN_FAILED: { label: "Login gagal", tone: "critical" },
  LOGOUT: { label: "Logout", tone: "neutral" },
  LOGOUT_IDLE: { label: "Logout otomatis", tone: "neutral" },
  DELETE: { label: "Hapus", tone: "warning" },
  GRANT_HR_ADMIN: { label: "Beri akses HR", tone: "warning" },
  REVOKE_HR_ADMIN: { label: "Cabut akses HR", tone: "warning" },
  ACTIVATE_USER: { label: "Aktifkan akun", tone: "warning" },
  DEACTIVATE_USER: { label: "Nonaktifkan akun", tone: "warning" },
  ENABLE_2FA: { label: "Aktifkan 2FA", tone: "good" },
  USE_2FA_RECOVERY_CODE: { label: "Kode pemulihan", tone: "critical" },
  SECURITY_SCAN: { label: "Scan keamanan", tone: "neutral" },
}

function time(d: Date) {
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
}
function dateTime(d: Date) {
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
}
function dateValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}
function relative(d: Date, now: Date) {
  const min = Math.round((now.getTime() - d.getTime()) / 60000)
  if (min < 1) return "baru saja"
  if (min < 60) return `${min} mnt lalu`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} jam lalu`
  return `${Math.round(h / 24)} hari lalu`
}
function bytes(n: number) {
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`
  return `${(n / 1024 ** 3).toFixed(2)} GB`
}
function duration(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  return d > 0 ? `${d} hari ${h} jam` : h > 0 ? `${h} jam ${m} mnt` : `${m} menit`
}
function pct(part: number, total: number) {
  return total ? Math.round((part / total) * 100) : 0
}

function Pill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium", TONE[tone], className)}>
      {children}
    </span>
  )
}

function Panel({
  icon: Icon,
  title,
  description,
  href,
  hrefLabel,
  className,
  id,
  children,
}: {
  icon: typeof Info
  title: string
  description?: string
  href?: string
  hrefLabel?: string
  className?: string
  id?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className={cn("flex min-w-0 scroll-mt-4 flex-col rounded-xl border bg-card shadow-sm", className)}>
      <header className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="size-4" />
          </span>
          <div className="min-w-0 leading-tight">
            <h2 className="truncate text-sm font-semibold">{title}</h2>
            {description ? <p className="truncate text-xs text-muted-foreground">{description}</p> : null}
          </div>
        </div>
        {href ? (
          <Link
            href={href}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors hover:bg-muted"
          >
            {hrefLabel ?? "Lihat"} <ArrowRight className="size-3" />
          </Link>
        ) : null}
      </header>
      <div className="min-w-0 flex-1">{children}</div>
    </section>
  )
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-5 py-10 text-center text-sm text-muted-foreground">
      <ShieldCheck className="size-7 text-emerald-600 dark:text-emerald-400" />
      {children}
    </div>
  )
}

// Daftar batang horizontal sederhana: label | batang | angka.
function Bars({ rows, empty, total }: { rows: Count[]; empty: string; total?: number }) {
  if (rows.length === 0) return <p className="px-5 py-6 text-center text-xs text-muted-foreground">{empty}</p>
  const max = Math.max(...rows.map((r) => r.count))
  return (
    <ul className="grid gap-2.5 px-5 py-4">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
          <span className="truncate text-xs" title={r.label}>
            {r.label}
          </span>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(3, pct(r.count, max))}%` }} />
          </div>
          <span className="min-w-[3ch] text-right text-xs font-semibold tabular-nums">
            {r.count.toLocaleString("id-ID")}
            {total ? <span className="ml-1 font-normal text-muted-foreground">{pct(r.count, total)}%</span> : null}
          </span>
        </li>
      ))}
    </ul>
  )
}

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: Tone }) {
  return (
    <div className="min-w-0 rounded-lg bg-muted/50 px-3 py-2.5">
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 truncate text-lg leading-snug font-semibold tabular-nums", tone ? TEXT_TONE[tone] : null)}>{value}</p>
      {hint ? <p className="truncate text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export async function SuperAdminDashboard({ greeting, range }: { greeting: string; range: RangeKey }) {
  const now = new Date()
  const r = RANGES[range]

  const [db, access, activity, accounts, securityLogs, openIssues, lastBackup, disk] = await Promise.all([
    getDatabaseHealth(),
    getAccessOverview(now).catch(() => null),
    getSecurityActivity(range, now).catch(() => null),
    getAccountHealth(now).catch(() => null),
    getRecentSecurityLogs(12).catch(() => []),
    prisma.issueReport.count({ where: { status: { in: ["BARU", "DIPROSES"] } } }).catch(() => 0),
    prisma.backup
      .findFirst({ orderBy: { startedAt: "desc" }, select: { status: true, startedAt: true } })
      .catch(() => null),
    getDiskUsage(),
  ])
  const anomalies = activity ? await detectUserAnomalies(now, activity.since, r.short).catch(() => []) : []
  const server = getServerInfo()

  const critical = anomalies.filter((a) => a.severity === "critical").length
  const warning = anomalies.filter((a) => a.severity === "warning").length
  const lockedCount = access?.lockedUsers.length ?? 0
  const blockedIpCount = access?.blockedIps.length ?? 0
  const failedLogins = activity?.failedLogins ?? 0
  const loginTotal = (activity?.logins ?? 0) + failedLogins
  const dbTone: Tone = !db.ok ? "critical" : db.latencyMs > 200 ? "warning" : "good"
  const diskTone: Tone = !disk ? "neutral" : disk.usedPercent >= 90 ? "critical" : disk.usedPercent >= 80 ? "warning" : "good"
  const backupAgeDays = lastBackup ? (now.getTime() - lastBackup.startedAt.getTime()) / 86400000 : null
  const logHref = `/admin/log-aktivitas?dari=${dateValue(activity?.since ?? now)}&sampai=${dateValue(now)}`

  const overall: Tone =
    !db.ok || critical > 0 || (access?.superAdminsWithout2fa.length ?? 0) > 0 || diskTone === "critical"
      ? "critical"
      : warning > 0 || lockedCount > 0 || blockedIpCount > 0 || failedLogins >= 5 || diskTone === "warning"
        ? "warning"
        : "good"
  const overallText = { good: "Semua sistem normal", warning: "Ada yang perlu dicek", critical: "Butuh tindakan segera", neutral: "" }[overall]

  const tiles = [
    {
      label: "Database",
      icon: Database,
      tone: dbTone,
      value: db.ok ? `${db.latencyMs} ms` : "Terputus",
      hint: db.ok ? (dbTone === "good" ? "respon normal" : "respon lambat") : "periksa server",
      href: "#server",
    },
    {
      label: "Pengguna login",
      icon: Users,
      tone: "neutral" as Tone,
      value: activity?.uniqueUsers ?? "-",
      hint: `akun unik · ${activity?.logins ?? 0} login`,
      href: "#login",
    },
    {
      label: "Login gagal",
      icon: LogIn,
      tone: (failedLogins === 0 ? "good" : failedLogins >= 10 ? "critical" : "warning") as Tone,
      value: failedLogins,
      hint: loginTotal ? `${pct(failedLogins, loginTotal)}% dari ${loginTotal} percobaan` : "tidak ada percobaan",
      href: "#gagal",
    },
    {
      label: "Anomali",
      icon: ShieldAlert,
      tone: (critical ? "critical" : warning ? "warning" : "good") as Tone,
      value: anomalies.length,
      hint: anomalies.length ? `${critical} kritis · ${warning} perlu dicek` : "tidak ada temuan",
      href: "#anomali",
    },
    {
      label: "Akun terkunci",
      icon: UserRoundX,
      tone: (lockedCount ? "warning" : "good") as Tone,
      value: lockedCount,
      hint: lockedCount ? "menunggu dibuka" : "tidak ada",
      href: "#blokir",
    },
    {
      label: "IP diblokir",
      icon: Network,
      tone: (blockedIpCount ? "warning" : "good") as Tone,
      value: blockedIpCount,
      hint: blockedIpCount ? "sementara/permanen" : "tidak ada",
      href: "#blokir",
    },
  ]

  const checks: { label: string; ok: boolean; text: string; href: string; icon: typeof Info }[] = [
    {
      label: "2FA Super Admin",
      icon: KeyRound,
      ok: (access?.superAdminsWithout2fa.length ?? 0) === 0,
      text: access?.superAdminsWithout2fa.length ? `Belum aktif: ${access.superAdminsWithout2fa.join(", ")}` : "Semua aktif",
      href: "/admin/manajemen-pengguna",
    },
    {
      label: "Backup terakhir",
      icon: DatabaseBackup,
      ok: !!lastBackup && lastBackup.status !== "FAILED" && (backupAgeDays ?? 99) <= 7,
      text: !lastBackup
        ? "Belum pernah backup"
        : lastBackup.status === "FAILED"
          ? `Gagal · ${dateTime(lastBackup.startedAt)}`
          : lastBackup.status === "RUNNING"
            ? "Sedang berjalan"
            : `${relative(lastBackup.startedAt, now)}${(backupAgeDays ?? 0) > 7 ? " — lebih dari 7 hari" : ""}`,
      href: "/admin/backup",
    },
    {
      label: "Ruang disk",
      icon: HardDrive,
      ok: diskTone === "good",
      text: disk ? `${Math.round(disk.usedPercent)}% terpakai · sisa ${bytes(disk.freeBytes)}` : "Tidak dapat dibaca",
      href: "/admin/monitoring-system/penyimpanan",
    },
    {
      label: "Laporan kendala",
      icon: MessageSquareWarning,
      ok: openIssues === 0,
      text: openIssues ? `${openIssues} belum selesai` : "Tidak ada yang terbuka",
      href: "/admin/monitoring-system/laporan-kendala",
    },
    {
      label: "Akun tidak aktif dipakai",
      icon: UserCog,
      ok: (accounts?.dormant.length ?? 0) === 0,
      text: accounts?.dormant.length ? `${accounts.dormant.length} akun tidak login > ${DORMANT_DAYS} hari` : "Tidak ada",
      href: "#akun",
    },
  ]

  return (
    <div className="grid gap-5">
      {/* Kepala */}
      <section className="flex flex-col gap-4 rounded-xl border bg-card px-5 py-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl", TONE[overall])}>
            {overall === "good" ? <ShieldCheck className="size-6" /> : <ShieldAlert className="size-6" />}
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{greeting}</p>
            <h1 className="text-xl font-semibold">Dashboard Sistem</h1>
            <p className={cn("text-sm font-medium", TEXT_TONE[overall])}>{overallText}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <nav className="flex gap-1 rounded-lg bg-muted p-1 text-xs" aria-label="Rentang waktu">
            {(Object.keys(RANGES) as RangeKey[]).map((key) => (
              <Link
                key={key}
                href={key === "24j" ? "/admin/dashboard" : `/admin/dashboard?rentang=${key}`}
                aria-current={key === range ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 font-medium transition-colors",
                  key === range ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {RANGES[key].short}
              </Link>
            ))}
          </nav>
          <RefreshButton
            updatedAt={now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}
          />
        </div>
      </section>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((t) => (
          <Link
            key={t.label}
            href={t.href}
            className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary/40"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs text-muted-foreground">{t.label}</span>
              <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-lg", TONE[t.tone])}>
                <t.icon className="size-3.5" />
              </span>
            </div>
            <p className="text-2xl leading-none font-semibold tabular-nums">{t.value}</p>
            <p className="truncate text-[11px] text-muted-foreground">{t.hint}</p>
          </Link>
        ))}
      </div>

      {/* Aktivitas & pemeriksaan */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          icon={Activity}
          title={`Aktivitas ${r.short}`}
          description={
            activity
              ? `${activity.total.toLocaleString("id-ID")} aktivitas · ${activity.uniqueIps} IP unik · per ${r.mode === "hour" ? "jam" : "hari"}`
              : "Gagal dimuat"
          }
          href={logHref}
          hrefLabel="Log Aktivitas"
        >
          {activity ? (
            <div className="grid gap-5 px-5 pt-8 pb-5">
              <HourlyActivityChart buckets={activity.buckets} mode={r.mode} />
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat label="Login berhasil" value={activity.logins} tone="good" />
                <Stat label="Login gagal" value={activity.failedLogins} tone={activity.failedLogins ? "critical" : undefined} />
                <Stat label="Logout" value={activity.logouts} />
                <Stat label="Logout otomatis" value={activity.idleLogouts} hint="karena tidak aktif" />
              </div>
            </div>
          ) : (
            <p className="px-5 py-6 text-sm text-muted-foreground">Data aktivitas gagal dimuat.</p>
          )}
        </Panel>

        <Panel icon={ShieldCheck} title="Pemeriksaan sistem" description="Hal yang sebaiknya selalu hijau.">
          <ul className="divide-y">
            {checks.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", TONE[c.ok ? "good" : "warning"])}>
                    <c.icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-sm font-medium">{c.label}</p>
                    <p className="truncate text-xs text-muted-foreground" title={c.text}>
                      {c.text}
                    </p>
                  </div>
                  {c.ok ? (
                    <CheckCircle2 className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      {/* Anomali & blokir */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel id="anomali" icon={ShieldAlert} title="Anomali pengguna" description={`Pola tak biasa dari Log Aktivitas, ${r.label}.`}>
          {anomalies.length === 0 ? (
            <Empty>Tidak ada pola mencurigakan dalam {r.label}.</Empty>
          ) : (
            <ul className="max-h-[28rem] divide-y overflow-y-auto">
              {anomalies.slice(0, 40).map((a) => {
                const s = SEVERITY[a.severity]
                return (
                  <li key={a.key}>
                    <Link
                      href={`/admin/log-aktivitas?dari=${dateValue(a.at)}&sampai=${dateValue(a.at)}`}
                      className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-muted/50"
                      title="Buka Log Aktivitas di tanggal ini"
                    >
                      <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", TONE[s.tone])}>
                        <s.icon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <p className="text-sm font-medium">{a.title}</p>
                          <Pill tone={s.tone}>{s.label}</Pill>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-medium text-foreground">{a.username}</span> — {a.detail}
                        </p>
                      </div>
                      <span className="shrink-0 text-right text-[11px] leading-tight text-muted-foreground tabular-nums">
                        {dateTime(a.at)}
                        <span className="block">{relative(a.at, now)}</span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <Panel id="blokir" icon={Lock} title="Diblokir" description="Akun terkunci & IP diblokir saat ini." href="/admin/manajemen-pengguna" hrefLabel="Kelola">
          {lockedCount === 0 && blockedIpCount === 0 ? (
            <Empty>Tidak ada akun atau IP yang diblokir.</Empty>
          ) : (
            <div className="grid gap-4 px-5 py-4">
              {lockedCount ? (
                <div className="grid gap-2">
                  <p className="text-xs font-medium text-muted-foreground">Akun terkunci ({lockedCount})</p>
                  <ul className="divide-y rounded-lg border">
                    {access!.lockedUsers.slice(0, 6).map((u) => (
                      <li key={u.username} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span className="flex min-w-0 items-center gap-2 text-sm">
                          <UserRoundX className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span className="truncate">{u.username}</span>
                        </span>
                        <span className="shrink-0 text-[11px] text-muted-foreground">{dateTime(u.lockedAt)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {blockedIpCount ? (
                <div className="grid gap-2">
                  <p className="text-xs font-medium text-muted-foreground">IP diblokir ({blockedIpCount})</p>
                  <ul className="divide-y rounded-lg border">
                    {access!.blockedIps.slice(0, 6).map((b) => (
                      <li key={b.ip} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0 leading-tight">
                          <p className="truncate font-mono text-xs">{b.ip}</p>
                          {b.lastUsername ? <p className="truncate text-[11px] text-muted-foreground">terakhir: {b.lastUsername}</p> : null}
                        </div>
                        <Pill tone={b.permanent ? "critical" : "warning"}>
                          {b.permanent ? "Permanen" : b.blockedUntil ? `s.d. ${time(b.blockedUntil)}` : "-"}
                        </Pill>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </Panel>
      </div>

      {/* Rincian login, perangkat, modul */}
      {activity ? (
        <div className="grid gap-5 lg:grid-cols-3">
          <Panel id="login" icon={LogIn} title="Login per role" description={`${activity.logins} login berhasil, ${r.label}.`}>
            <Bars rows={activity.loginsByRole} empty="Belum ada login." total={activity.logins} />
          </Panel>
          <Panel
            icon={MonitorSmartphone}
            title="Perangkat & browser"
            description={activity.logins ? `${pct(activity.mobileLogins, activity.logins)}% login dari HP/tablet` : "Dari login berhasil."}
          >
            <div className="grid grid-cols-1 divide-y">
              <div>
                <p className="px-5 pt-3 text-[11px] font-medium text-muted-foreground">Sistem operasi</p>
                <Bars rows={activity.systems} empty="Belum ada data." total={activity.logins} />
              </div>
              <div>
                <p className="px-5 pt-3 text-[11px] font-medium text-muted-foreground">Browser</p>
                <Bars rows={activity.browsers} empty="Belum ada data." total={activity.logins} />
              </div>
            </div>
          </Panel>
          <Panel icon={BarChart3} title="Jenis aktivitas" description="Aksi & modul yang paling sering tercatat.">
            <div className="grid grid-cols-1 divide-y">
              <div>
                <p className="px-5 pt-3 text-[11px] font-medium text-muted-foreground">Aksi</p>
                <Bars rows={activity.byAction.slice(0, 6)} empty="Belum ada aktivitas." />
              </div>
              <div>
                <p className="px-5 pt-3 text-[11px] font-medium text-muted-foreground">Modul data</p>
                <Bars rows={activity.byModule.slice(0, 6)} empty="Belum ada perubahan data." />
              </div>
            </div>
          </Panel>
        </div>
      ) : null}

      {/* IP & login gagal */}
      {activity ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Panel icon={Globe} title="Alamat IP teratas" description="Diurutkan dari login gagal terbanyak, lalu jumlah aktivitas.">
            {activity.topIps.length === 0 ? (
              <Empty>Belum ada aktivitas tercatat.</Empty>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-[11px] text-muted-foreground">
                    <tr className="border-b">
                      <th className="px-5 py-2 font-medium">IP</th>
                      <th className="px-3 py-2 text-right font-medium">Aktivitas</th>
                      <th className="px-3 py-2 text-right font-medium">Gagal</th>
                      <th className="px-3 py-2 text-right font-medium">Akun</th>
                      <th className="px-5 py-2 font-medium">Terakhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {activity.topIps.map((ip) => {
                      const blocked = access?.blockedIps.some((b) => b.ip === ip.ip)
                      return (
                        <tr key={ip.ip}>
                          <td className="px-5 py-2.5">
                            <span className="flex items-center gap-2">
                              <span className="font-mono text-xs">{ip.ip}</span>
                              {blocked ? <Pill tone="critical">Diblokir</Pill> : null}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">{ip.count.toLocaleString("id-ID")}</td>
                          <td className={cn("px-3 py-2.5 text-right tabular-nums", ip.failed ? "font-semibold text-rose-700 dark:text-rose-400" : "text-muted-foreground")}>
                            {ip.failed}
                          </td>
                          <td className={cn("px-3 py-2.5 text-right tabular-nums", ip.users >= 3 ? "font-semibold text-amber-700 dark:text-amber-400" : null)}>
                            {ip.users}
                          </td>
                          <td className="px-5 py-2.5 text-xs whitespace-nowrap text-muted-foreground">
                            {ip.lastUsername} · {relative(ip.lastAt, now)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel id="gagal" icon={XCircle} title="Login gagal per username" description="Username tak dikenal bisa berarti ada yang menebak akun.">
            {activity.failedByUsername.length === 0 ? (
              <Empty>Tidak ada login gagal dalam {r.label}.</Empty>
            ) : (
              <ul className="divide-y">
                {activity.failedByUsername.map((f) => (
                  <li key={f.username} className="flex items-center gap-3 px-5 py-2.5">
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="flex flex-wrap items-center gap-2 text-sm">
                        <span className="truncate font-medium">{f.username}</span>
                        {f.exists ? null : <Pill tone="warning">Akun tidak ada</Pill>}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {f.ips} IP{f.lastIp ? ` · terakhir ${f.lastIp}` : ""} · {relative(f.lastAt, now)}
                      </p>
                    </div>
                    <span className={cn("shrink-0 text-sm font-semibold tabular-nums", f.count >= 5 ? "text-rose-700 dark:text-rose-400" : null)}>
                      {f.count}×
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ) : null}

      {/* Log, pengguna aktif, kesehatan akun */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel icon={KeyRound} title="Log keamanan terbaru" description="Login, logout, hak akses, dan penghapusan data." href="/admin/log-aktivitas" hrefLabel="Semua log">
          {securityLogs.length === 0 ? (
            <Empty>Belum ada log.</Empty>
          ) : (
            <ul className="divide-y">
              {securityLogs.map((l) => {
                const st = ACTION_STYLE[l.action] ?? { label: l.action, tone: "neutral" as Tone }
                return (
                  <li key={l.id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 px-5 py-2.5 sm:grid-cols-[4.5rem_8rem_minmax(0,1fr)_auto]">
                    <span className="pt-0.5 text-xs leading-tight text-muted-foreground tabular-nums">
                      {time(l.createdAt)}
                      {l.createdAt.toDateString() !== now.toDateString() ? (
                        <span className="block text-[10px]">{l.createdAt.toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}</span>
                      ) : null}
                    </span>
                    <Pill tone={st.tone} className="w-fit">
                      {st.label}
                    </Pill>
                    <p className="col-span-2 min-w-0 truncate text-sm sm:col-span-1" title={l.description}>
                      <span className="font-medium">{l.username}</span>
                      <span className="text-muted-foreground"> — {l.description}</span>
                    </p>
                    <span className="hidden font-mono text-[11px] text-muted-foreground sm:block">{l.ipAddress ?? "-"}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>

        <div className="grid gap-5">
          <Panel icon={Users} title="Pengguna paling aktif" description={`Jumlah aktivitas tercatat, ${r.short}.`}>
            <Bars rows={activity?.topUsers ?? []} empty="Belum ada aktivitas." />
          </Panel>

          <Panel id="akun" icon={UserCog} title="Kesehatan akun" href="/admin/manajemen-pengguna" hrefLabel="Kelola">
            {accounts ? (
              <div className="grid gap-4 px-5 py-4">
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Akun aktif" value={accounts.active} hint={`${accounts.inactive} nonaktif`} />
                  <Stat
                    label="Wajib ganti password"
                    value={accounts.mustChangePassword}
                    tone={accounts.mustChangePassword ? "warning" : undefined}
                    hint="password awal/reset"
                  />
                  <Stat label="Belum pernah login" value={accounts.neverLoggedIn} hint="akun aktif" />
                  <Stat
                    label={`Tidak login > ${DORMANT_DAYS} hari`}
                    value={accounts.dormant.length}
                    tone={accounts.dormant.length ? "warning" : undefined}
                    hint="pertimbangkan nonaktif"
                  />
                </div>
                {access ? (
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {access.roleCounts.map((rc) => (
                      <div key={rc.role} className="rounded-lg border px-2 py-2">
                        <p className="text-lg leading-tight font-semibold tabular-nums">{rc.active}</p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {rc.role === "SUPER_ADMIN" ? "Super Admin" : rc.role === "HR_ADMIN" ? "HR Admin" : "Pegawai"}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : null}
                {accounts.dormant.length ? (
                  <div className="grid gap-1.5">
                    <p className="text-[11px] font-medium text-muted-foreground">Akun lama tidak login</p>
                    <ul className="divide-y rounded-lg border text-sm">
                      {accounts.dormant.slice(0, 5).map((d) => (
                        <li key={d.username} className="flex items-center justify-between gap-3 px-3 py-1.5">
                          <span className="truncate">{d.username}</span>
                          <span className="shrink-0 text-[11px] text-muted-foreground">
                            {d.lastLogin ? relative(d.lastLogin, now) : "belum pernah"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="px-5 py-6 text-sm text-muted-foreground">Data akun gagal dimuat.</p>
            )}
          </Panel>
        </div>
      </div>

      {/* Server & penyimpanan */}
      <Panel id="server" icon={Cpu} title="Server & penyimpanan" description="Kondisi aplikasi, database, dan disk saat halaman dimuat." href="/admin/monitoring-system/dashboard" hrefLabel="Monitoring">
        <div className="grid gap-5 px-5 py-4 lg:grid-cols-3">
          <div className="grid content-start gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Aplikasi</p>
            <div className="grid grid-cols-2 gap-2">
              <Stat label="Versi HRIS" value={`v${server.appVersion}`} />
              <Stat label="Node.js" value={server.nodeVersion} hint={server.platform} />
              <Stat label="Berjalan sejak" value={duration(server.uptimeSeconds)} hint="proses aplikasi" />
              <Stat label="Memori" value={bytes(server.rssBytes)} hint={`heap ${bytes(server.heapUsedBytes)} / ${bytes(server.heapTotalBytes)}`} />
            </div>
          </div>
          <div className="grid content-start gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Database</p>
            {db.ok ? (
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Respon" value={`${db.latencyMs} ms`} tone={dbTone} />
                <Stat label="Server" value={db.version.split("-")[0]} hint={db.version.includes("MariaDB") ? "MariaDB" : "MySQL"} />
                <Stat label="Ukuran data" value={bytes(db.sizeBytes)} hint={`${db.tableCount} tabel`} />
                <Stat label="Koneksi aktif" value={db.connections ?? "-"} hint={db.uptimeSeconds != null ? `uptime ${duration(db.uptimeSeconds)}` : undefined} />
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-sm">
                <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="min-w-0 break-words">{db.error}</span>
              </div>
            )}
          </div>
          <div className="grid content-start gap-2">
            <p className="text-[11px] font-medium text-muted-foreground">Disk server</p>
            {disk ? (
              <div className="grid gap-3 rounded-lg bg-muted/50 px-3 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={cn("text-2xl font-semibold tabular-nums", TEXT_TONE[diskTone])}>{Math.round(disk.usedPercent)}%</span>
                  <span className="text-xs text-muted-foreground">terpakai</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-background">
                  <div
                    className={cn("h-full rounded-full", diskTone === "critical" ? "bg-rose-500" : diskTone === "warning" ? "bg-amber-500" : "bg-primary")}
                    style={{ width: `${Math.min(100, disk.usedPercent)}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {bytes(disk.usedBytes)} dari {bytes(disk.totalBytes)} · sisa {bytes(disk.freeBytes)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Tidak dapat membaca disk.</p>
            )}
          </div>
        </div>
      </Panel>
    </div>
  )
}
