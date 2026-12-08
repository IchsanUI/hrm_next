import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import {
  Building2,
  CalendarClock,
  CalendarDays,
  CheckCheck,
  ExternalLink,
  Megaphone,
  Paperclip,
  Pencil,
  PencilLine,
  Pin,
  ShieldCheck,
  Undo2,
  UserRound,
  Users,
} from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canManageAnnouncement, canManageAnnouncements } from "@/lib/announcement-access"
import { ANNOUNCEMENT_REMINDER_COOLDOWN_HOURS } from "@/lib/announcement-labels"
import {
  ANNOUNCEMENT_AUDIENCE_LABEL,
  ANNOUNCEMENT_STATUS_LABEL,
  type AnnouncementAudienceValue,
  type AnnouncementCategoryValue,
} from "@/lib/announcement-labels"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementAttachments, AnnouncementBody, AnnouncementCategoryBadge } from "@/components/announcement-body"
import { AnnouncementAdminActions } from "@/components/announcement-admin-actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

function formatDateTime(d: Date | null) {
  return d ? d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"
}

export default async function DetailPengumumanPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>
  searchParams: Promise<{ filter?: string }>
}) {
  const session = await auth()
  if (!canManageAnnouncements(session?.user)) redirect("/admin/dashboard")
  const { publicId } = await params
  const { filter } = await searchParams

  const a = await prisma.announcement.findUnique({
    where: { publicId },
    include: {
      attachments: { orderBy: { id: "asc" } },
      targets: { include: { department: { select: { name: true } }, employee: { select: { fullName: true } } } },
      recipients: {
        orderBy: { id: "asc" },
        include: { user: { select: { username: true, employee: { select: { fullName: true, department: { select: { name: true } } } } } } },
      },
    },
  })
  if (!a || !canManageAnnouncement(session?.user, a)) notFound()

  // Admin yang juga penerima: membuka halaman ini dihitung sebagai membaca.
  const now = new Date()
  if (a.status === "TERBIT") {
    await prisma.announcementRecipient.updateMany({
      where: { announcementId: a.id, userId: Number(session!.user.id), readAt: null },
      data: { readAt: now },
    })
  }

  const total = a.recipients.length
  const read = a.recipients.filter((r) => r.readAt).length
  const acknowledged = a.recipients.filter((r) => r.acknowledgedAt).length
  const pendingCount = a.recipients.filter((r) => !(a.mustAcknowledge ? r.acknowledgedAt : r.readAt)).length
  const nextReminderAt = a.lastReminderAt
    ? new Date(a.lastReminderAt.getTime() + ANNOUNCEMENT_REMINDER_COOLDOWN_HOURS * 3600 * 1000)
    : null
  // hanya diteruskan bila masa tunggu belum lewat
  const reminderBlockedUntil = nextReminderAt && nextReminderAt.getTime() > now.getTime() ? nextReminderAt.toISOString() : null
  const showUnread = filter === "belum"
  const listed = a.recipients.filter((r) => (showUnread ? !(a.mustAcknowledge ? r.acknowledgedAt : r.readAt) : true))
  const targetNames =
    a.audience === "BAGIAN"
      ? a.targets.map((t) => t.department?.name).filter(Boolean).join(", ")
      : a.audience === "ORANG"
        ? a.targets.map((t) => t.employee?.fullName).filter(Boolean).join(", ")
        : ""

  const published = a.status === "TERBIT" || a.status === "DITARIK"
  const pct = (n: number) => (total ? Math.round((n / total) * 100) : 0)
  const stats = [
    { label: "Penerima", value: total, hint: ANNOUNCEMENT_AUDIENCE_LABEL[a.audience as AnnouncementAudienceValue] },
    { label: "Sudah membaca", value: read, hint: `${pct(read)}% penerima` },
    { label: "Belum membaca", value: total - read, hint: `${pct(total - read)}% penerima` },
    ...(a.mustAcknowledge ? [{ label: "Sudah konfirmasi", value: acknowledged, hint: `${pct(acknowledged)}% penerima` }] : []),
  ]
  const info = [
    { icon: Building2, label: "Unit pengirim", value: a.senderUnit },
    { icon: UserRound, label: "Dibuat oleh", value: a.createdByName },
    {
      icon: Users,
      label: "Sasaran",
      value: `${ANNOUNCEMENT_AUDIENCE_LABEL[a.audience as AnnouncementAudienceValue]}${targetNames ? ` — ${targetNames}` : ""}`,
    },
    {
      icon: CalendarDays,
      label: a.status === "TERJADWAL" ? "Jadwal terbit" : "Tanggal terbit",
      value: a.status === "TERJADWAL" ? formatDateTime(a.scheduledAt) : a.publishedAt ? formatDateTime(a.publishedAt) : "Belum terbit",
    },
    ...(a.expiresAt ? [{ icon: CalendarClock, label: "Berakhir", value: formatDateTime(a.expiresAt) }] : []),
    ...(a.editedAt ? [{ icon: PencilLine, label: "Terakhir diperbarui", value: formatDateTime(a.editedAt) }] : []),
  ]

  return (
    <div className="grid gap-4">
      <Breadcrumb
        className="mb-0"
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Pengumuman", href: "/admin/pengumuman" },
          { label: a.title },
        ]}
      />

      <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex flex-col gap-4 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent px-5 py-5 sm:px-6 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 gap-4">
            <span className="hidden size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:flex">
              <Megaphone className="size-6" />
            </span>
            <div className="grid min-w-0 gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <AnnouncementCategoryBadge category={a.category as AnnouncementCategoryValue} />
                <Badge variant={a.status === "TERBIT" ? "default" : a.status === "DITARIK" ? "destructive" : "outline"}>
                  {ANNOUNCEMENT_STATUS_LABEL[a.status]}
                </Badge>
                {a.pinned ? (
                  <Badge variant="outline" className="gap-1 bg-background/70">
                    <Pin className="size-3" />
                    Penting
                  </Badge>
                ) : null}
                {a.mustAcknowledge ? (
                  <Badge variant="outline" className="gap-1 bg-background/70">
                    <ShieldCheck className="size-3" />
                    Wajib baca
                  </Badge>
                ) : null}
              </div>
              <h1 className="text-xl leading-snug font-semibold text-balance sm:text-2xl">{a.title}</h1>
              <p className="text-xs text-muted-foreground">
                {a.senderUnit} · dibuat oleh {a.createdByName}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 [&_button]:bg-background/80 [&_a]:bg-background/80">
            {a.status !== "DITARIK" ? (
              <Button variant="outline" nativeButton={false} render={<Link href={`/admin/pengumuman/${a.publicId}/ubah`} />}>
                <Pencil className="size-4" />
                Ubah
              </Button>
            ) : null}
            <AnnouncementAdminActions
              publicId={a.publicId}
              title={a.title}
              status={a.status}
              pendingCount={pendingCount}
              reminderBlockedUntil={reminderBlockedUntil}
            />
          </div>
        </div>

        {published ? (
          <dl className="grid grid-cols-2 divide-x divide-y border-t sm:divide-y-0 lg:grid-cols-4">
            {stats.map((st) => (
              <div key={st.label} className="grid gap-0.5 px-5 py-4 sm:px-6">
                <dt className="text-xs text-muted-foreground">{st.label}</dt>
                <dd className="text-2xl font-semibold tabular-nums">{st.value}</dd>
                <dd className="truncate text-[11px] text-muted-foreground">{st.hint}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>

      {a.status === "TERJADWAL" && a.scheduledAt ? (
        <p className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            <strong>Terjadwal</strong> — terbit otomatis pada {formatDateTime(a.scheduledAt)}. Penerima ditetapkan saat waktu tayang tiba.
          </span>
        </p>
      ) : null}

      {a.status === "DITARIK" ? (
        <p className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
          <Undo2 className="mt-0.5 size-4 shrink-0 text-destructive" />
          <span>
            <strong>Ditarik</strong> pada {formatDateTime(a.withdrawnAt)}. Alasan: {a.withdrawnReason}
          </span>
        </p>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="grid gap-4">
          <section className="rounded-xl border bg-card shadow-sm">
            <h2 className="border-b px-5 py-3 text-sm font-semibold sm:px-6">Isi pengumuman</h2>
            <div className="grid gap-5 px-5 py-5 sm:px-6">
              <AnnouncementBody body={a.body} className="max-w-3xl text-[15px] leading-relaxed text-foreground/90" />
              {a.linkUrl ? (
                <a
                  href={a.linkUrl}
                  className="inline-flex h-9 w-fit max-w-full items-center gap-2 rounded-lg border px-3 text-sm font-medium text-primary transition-colors hover:bg-muted"
                  target={a.linkUrl.startsWith("/") ? undefined : "_blank"}
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="size-4 shrink-0" />
                  <span className="truncate">{a.linkUrl}</span>
                </a>
              ) : null}
            </div>
            {a.attachments.length ? (
              <div className="grid gap-3 border-t px-5 py-4 sm:px-6">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <Paperclip className="size-4 text-primary" />
                  Lampiran ({a.attachments.length})
                </h3>
                <AnnouncementAttachments attachments={a.attachments} />
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border bg-card shadow-sm">
            <h2 className="border-b px-5 py-3 text-sm font-semibold sm:px-6">Detail</h2>
            <dl className="grid gap-4 px-5 py-4 sm:grid-cols-2 sm:px-6">
              {info.map((row) => (
                <div key={row.label} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <row.icon className="size-4" />
                  </span>
                  <div className="min-w-0 leading-tight">
                    <dt className="text-xs text-muted-foreground">{row.label}</dt>
                    <dd className="mt-0.5 text-sm font-medium break-words">{row.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <section className="rounded-xl border bg-card shadow-sm lg:sticky lg:top-4">
          <div className="grid gap-3 border-b px-5 py-4">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-semibold">Pembacaan</h2>
              {published ? <span className="text-xs font-medium text-primary tabular-nums">{pct(read)}% dibaca</span> : null}
            </div>
            {published ? (
              <>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${pct(read)}%` }} />
                </div>
                <div className="flex gap-1 rounded-lg bg-muted p-1 text-xs">
                  <Link
                    href={`/admin/pengumuman/${a.publicId}`}
                    className={`flex-1 rounded-md px-2 py-1.5 text-center font-medium transition-colors ${showUnread ? "text-muted-foreground hover:text-foreground" : "bg-card text-foreground shadow-sm"}`}
                  >
                    Semua ({total})
                  </Link>
                  <Link
                    href={`/admin/pengumuman/${a.publicId}?filter=belum`}
                    className={`flex-1 rounded-md px-2 py-1.5 text-center font-medium transition-colors ${showUnread ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                  >
                    Belum {a.mustAcknowledge ? "konfirmasi" : "membaca"} ({a.mustAcknowledge ? total - acknowledged : total - read})
                  </Link>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Belum ada penerima — daftar ditetapkan saat terbit.</p>
            )}
          </div>
          {published ? (
            <ul className="max-h-[32rem] divide-y overflow-y-auto">
              {listed.length === 0 ? (
                <li className="px-5 py-8 text-center text-xs text-muted-foreground">Semua penerima sudah {a.mustAcknowledge ? "konfirmasi" : "membaca"}.</li>
              ) : (
                listed.map((r) => {
                  const name = r.user.employee?.fullName ?? r.user.username
                  const done = a.mustAcknowledge ? !!r.acknowledgedAt : !!r.readAt
                  return (
                    <li key={r.id} className="flex items-center gap-3 px-5 py-2.5">
                      <span
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                      >
                        {name.trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0 flex-1 leading-tight">
                        <p className="truncate text-sm font-medium" title={name}>
                          {name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{r.user.employee?.department.name ?? "Akun sistem"}</p>
                      </div>
                      <div className="grid shrink-0 justify-items-end gap-0.5 text-right">
                        {r.readAt ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                            <CheckCheck className="size-3" />
                            Dibaca
                          </span>
                        ) : (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Belum dibaca</span>
                        )}
                        <span className="text-[10px] text-muted-foreground">
                          {a.mustAcknowledge
                            ? r.acknowledgedAt
                              ? `Konfirmasi ${formatDateTime(r.acknowledgedAt)}`
                              : "Belum konfirmasi"
                            : r.readAt
                              ? formatDateTime(r.readAt)
                              : ""}
                        </span>
                      </div>
                    </li>
                  )
                })
              )}
            </ul>
          ) : null}
        </section>
      </div>
    </div>
  )
}
