import Link from "next/link"
import { redirect } from "next/navigation"
import { Megaphone, Plus } from "lucide-react"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { ANNOUNCEMENT_HR_DAILY_LIMIT, canManageAnnouncements, isAnnouncementSuperAdmin } from "@/lib/announcement-access"
import { getRemainingAnnouncementQuota } from "@/lib/announcement"
import { ANNOUNCEMENT_AUDIENCE_LABEL, ANNOUNCEMENT_STATUS_LABEL, type AnnouncementAudienceValue, type AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementCategoryBadge } from "@/components/announcement-body"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"

function formatDateTime(d: Date | null) {
  return d ? d.toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—"
}

export default async function AdminPengumumanPage() {
  const session = await auth()
  if (!canManageAnnouncements(session?.user)) redirect("/admin/dashboard")

  const isSuper = isAnnouncementSuperAdmin(session?.user)
  const ownerWhere = isSuper ? {} : { createdByUserId: Number(session!.user.id) }
  const [rows, readCounts, quotaRemaining] = await Promise.all([
    prisma.announcement.findMany({
      where: ownerWhere,
      orderBy: [{ createdAt: "desc" }],
      include: { _count: { select: { recipients: true } } },
      take: 200,
    }),
    prisma.announcementRecipient.groupBy({
      by: ["announcementId"],
      where: { readAt: { not: null }, announcement: ownerWhere },
      _count: { _all: true },
    }),
    getRemainingAnnouncementQuota(session!.user),
  ])
  const readByAnnouncement = new Map(readCounts.map((g) => [g.announcementId, g._count._all]))

  return (
    <div className="grid gap-4">
      <Breadcrumb items={[{ label: "Dashboard", href: "/admin/dashboard" }, { label: "Pengumuman" }]} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Pengumuman</h1>
          <p className="text-sm text-muted-foreground">
            Kirim pengumuman ke semua pengguna, bagian tertentu, atau orang tertentu, dan pantau siapa yang sudah membaca.
          </p>
          {!isSuper ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Anda hanya melihat pengumuman buatan Anda. Sisa batas kirim hari ini: <strong>{quotaRemaining}</strong> dari {ANNOUNCEMENT_HR_DAILY_LIMIT}.
            </p>
          ) : null}
        </div>
        <Button nativeButton={false} render={<Link href="/admin/pengumuman/baru" />}>
          <Plus className="size-4" />
          Buat Pengumuman
        </Button>
      </div>

      {rows.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <span className="flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Megaphone className="size-5" />
            </span>
            <p className="text-sm font-medium">Belum ada pengumuman</p>
            <p className="max-w-xs text-xs text-muted-foreground">Buat pengumuman pertama, misalnya info pembaruan sistem.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-2">
          {rows.map((a) => {
            const total = a._count.recipients
            const read = readByAnnouncement.get(a.id) ?? 0
            return (
              <Link
                key={a.id}
                href={`/admin/pengumuman/${a.publicId}`}
                className="grid gap-1.5 rounded-xl border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <AnnouncementCategoryBadge category={a.category as AnnouncementCategoryValue} />
                  <Badge variant={a.status === "TERBIT" ? "default" : "outline"}>{ANNOUNCEMENT_STATUS_LABEL[a.status]}</Badge>
                  {a.pinned ? <Badge variant="outline">Penting</Badge> : null}
                  {a.mustAcknowledge ? <Badge variant="outline">Wajib baca</Badge> : null}
                </div>
                <p className="text-sm font-semibold">{a.title}</p>
                <p className="text-xs text-muted-foreground">
                  {a.senderUnit} · {a.createdByName} · {ANNOUNCEMENT_AUDIENCE_LABEL[a.audience as AnnouncementAudienceValue]} ·{" "}
                  {a.status === "DRAF"
                    ? `dibuat ${formatDateTime(a.createdAt)}`
                    : a.status === "TERJADWAL"
                      ? `tayang ${formatDateTime(a.scheduledAt)}`
                      : `terbit ${formatDateTime(a.publishedAt)}`}
                </p>
                {a.status === "TERBIT" || a.status === "DITARIK" ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary" style={{ width: `${total ? Math.round((read / total) * 100) : 0}%` }} />
                    </div>
                    {read}/{total} sudah membaca
                  </div>
                ) : null}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
