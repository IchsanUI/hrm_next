import Link from "next/link"
import { redirect } from "next/navigation"
import { Bell, Lock, Megaphone, Pin } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { formatRelativeTime } from "@/lib/relative-time"
import { NotificationsPageContent } from "@/components/notifications-page-content"
import type { NotificationItem } from "@/components/notifications-menu"
import { announcementExcerpt, archiveWindowStart } from "@/lib/announcement"
import {
  ANNOUNCEMENT_ARCHIVE_MONTHS,
  ANNOUNCEMENT_CATEGORIES,
  ANNOUNCEMENT_CATEGORY_LABEL,
  type AnnouncementCategoryValue,
} from "@/lib/announcement-labels"
import { cn } from "@/lib/utils"
import { getFeatureLocksFor } from "@/lib/feature-flags"
import { FEATURE_MENU_LABEL, lockedPageHref } from "@/lib/feature-registry"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementCategoryBadge } from "@/components/announcement-body"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

function formatDate(d: Date | null) {
  return d ? d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : ""
}

export default async function PengumumanPegawaiPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; q?: string; tab?: string }>
}) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { kategori, q, tab } = await searchParams
  const showNotifications = tab === "notifikasi"
  const userId = Number(session.user.id)
  const category = ANNOUNCEMENT_CATEGORIES.find((c) => c === kategori)
  const query = q?.trim() ?? ""
  // Fitur Pengumuman nonaktif: hanya tab Notifikasi yang bisa dibuka (proxy
  // mengalihkan tab Pengumuman ke halaman keterangan).
  const announcementLock = (await getFeatureLocksFor(session.user))["pengumuman"] ?? null

  const [unreadAnnouncements, unreadNotifications] = await Promise.all([
    prisma.announcementRecipient.count({
      where: { userId, readAt: null, announcement: { status: "TERBIT", publishedAt: { gte: archiveWindowStart() } } },
    }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ])

  const notificationRows = showNotifications
    ? await prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 })
    : []
  const notificationItems: NotificationItem[] = notificationRows.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    link: n.link,
    isRead: n.isRead,
    createdAt: formatRelativeTime(n.createdAt),
  }))

  const rows = showNotifications ? [] : await prisma.announcementRecipient.findMany({
    where: {
      userId,
      announcement: {
        status: "TERBIT",
        publishedAt: { gte: archiveWindowStart() },
        ...(category ? { category } : {}),
        ...(query ? { OR: [{ title: { contains: query } }, { body: { contains: query } }] } : {}),
      },
    },
    orderBy: { announcement: { publishedAt: "desc" } },
    take: 100,
    include: { announcement: true },
  })

  const href = (cat?: string) => {
    const p = new URLSearchParams()
    if (cat) p.set("kategori", cat)
    if (query) p.set("q", query)
    const s = p.toString()
    return s ? `/pegawai/pengumuman?${s}` : "/pegawai/pengumuman"
  }

  return (
    <div className="grid gap-4">
      <Breadcrumb items={[{ label: "Dashboard", href: "/pegawai/dashboard" }, { label: "Pengumuman" }]} />
      <div>
        <h1 className="text-2xl font-semibold">Pengumuman</h1>
        <p className="text-sm text-muted-foreground">Pengumuman dari admin dan notifikasi aktivitas Anda, dalam satu tempat.</p>
      </div>

      <div className="flex gap-1 border-b" role="tablist">
        {[
          {
            key: "pengumuman",
            label: "Pengumuman",
            icon: Megaphone,
            unread: announcementLock ? 0 : unreadAnnouncements,
            href: announcementLock ? lockedPageHref("pengumuman") : "/pegawai/pengumuman",
            locked: announcementLock ? FEATURE_MENU_LABEL[announcementLock.status] : null,
          },
          { key: "notifikasi", label: "Notifikasi", icon: Bell, unread: unreadNotifications, href: "/pegawai/pengumuman?tab=notifikasi", locked: null },
        ].map((t) => {
          const active = (t.key === "notifikasi") === showNotifications
          return (
            <Link
              key={t.key}
              href={t.href}
              role="tab"
              aria-selected={active}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              <t.icon className="size-4" />
              {t.label}
              {t.locked ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-px text-[10px] font-medium text-muted-foreground">
                  <Lock className="size-2.5" />
                  {t.locked}
                </span>
              ) : null}
              {t.unread > 0 ? (
                <span className="rounded-full bg-primary px-1.5 py-px text-[10px] font-semibold text-primary-foreground">{t.unread}</span>
              ) : null}
            </Link>
          )
        })}
      </div>

      {showNotifications ? (
        <NotificationsPageContent notifications={notificationItems} embedded />
      ) : (
      <>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={href()}
          className={cn("rounded-full border px-3 py-1 text-xs font-medium", !category ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
        >
          Semua
        </Link>
        {ANNOUNCEMENT_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={href(c)}
            className={cn("rounded-full border px-3 py-1 text-xs font-medium", category === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {ANNOUNCEMENT_CATEGORY_LABEL[c]}
          </Link>
        ))}
        <form action="/pegawai/pengumuman" className="ml-auto flex items-center gap-2">
          {category ? <input type="hidden" name="kategori" value={category} /> : null}
          <Input name="q" defaultValue={query} placeholder="Cari pengumuman" className="h-8 w-48" />
        </form>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Megaphone className="size-5" />
            </span>
            <p className="text-sm font-medium">{query || category ? "Tidak ada pengumuman yang cocok" : "Belum ada pengumuman"}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2">
          {rows.map(({ announcement: a, readAt, id }) => (
            <Link
              key={id}
              href={`/pegawai/pengumuman/${a.publicId}`}
              className={cn("grid gap-1.5 rounded-xl border p-4 transition-colors hover:bg-muted/40", readAt ? "bg-card" : "border-primary/40 bg-primary/5")}
            >
              <div className="flex flex-wrap items-center gap-2">
                <AnnouncementCategoryBadge category={a.category as AnnouncementCategoryValue} />
                {a.pinned ? <Pin className="size-3.5 text-muted-foreground" aria-label="Penting" /> : null}
                {!readAt ? <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">Baru</span> : null}
                <span className="ml-auto text-xs text-muted-foreground">{formatDate(a.publishedAt)}</span>
              </div>
              <p className="text-sm font-semibold">{a.title}</p>
              <p className="line-clamp-2 text-xs text-muted-foreground">{announcementExcerpt(a.body, 220)}</p>
              <p className="text-[11px] text-muted-foreground">{a.senderUnit} · {a.createdByName}</p>
            </Link>
          ))}
        </div>
      )}
      </>
      )}
    </div>
  )
}
