import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canManageAnnouncement, canManageAnnouncements, categoriesAllowedFor } from "@/lib/announcement-access"
import { getRemainingAnnouncementQuota } from "@/lib/announcement"
import { loadAnnouncementAudienceOptions } from "@/lib/announcement"
import type { AnnouncementAudienceValue, AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementForm } from "@/components/announcement-form"

function dateInput(d: Date | null) {
  if (!d) return ""
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

export default async function UbahPengumumanPage({ params }: { params: Promise<{ publicId: string }> }) {
  const session = await auth()
  if (!canManageAnnouncements(session?.user)) redirect("/admin/dashboard")
  const { publicId } = await params
  const a = await prisma.announcement.findUnique({
    where: { publicId },
    include: { targets: true, attachments: { orderBy: { id: "asc" } } },
  })
  if (!a || !canManageAnnouncement(session?.user, a)) notFound()
  if (a.status === "DITARIK") redirect(`/admin/pengumuman/${publicId}`)
  const [{ departments, employees }, quotaRemaining] = await Promise.all([
    loadAnnouncementAudienceOptions(),
    getRemainingAnnouncementQuota(session!.user),
  ])

  return (
    <div className="grid gap-4">
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Pengumuman", href: "/admin/pengumuman" },
          { label: a.title, href: `/admin/pengumuman/${publicId}` },
          { label: "Ubah" },
        ]}
      />
      <h1 className="text-2xl font-semibold">Ubah Pengumuman</h1>
      <AnnouncementForm
        departments={departments}
        employees={employees}
        categories={categoriesAllowedFor(session?.user)}
        quotaRemaining={a.submittedAt ? null : quotaRemaining}
        initial={{
          publicId: a.publicId,
          status: a.status === "TERBIT" ? "TERBIT" : a.status === "TERJADWAL" ? "TERJADWAL" : "DRAF",
          title: a.title,
          body: a.body,
          category: a.category as AnnouncementCategoryValue,
          senderUnit: a.senderUnit,
          linkUrl: a.linkUrl ?? "",
          expiresAt: dateInput(a.expiresAt),
          scheduledAt: a.scheduledAt ? `${dateInput(a.scheduledAt)}T${String(a.scheduledAt.getHours()).padStart(2, "0")}:${String(a.scheduledAt.getMinutes()).padStart(2, "0")}` : "",
          pinned: a.pinned,
          mustAcknowledge: a.mustAcknowledge,
          audience: a.audience as AnnouncementAudienceValue,
          departmentIds: a.targets.map((t) => t.departmentId).filter((x): x is number => x !== null),
          employeeIds: a.targets.map((t) => t.employeeId).filter((x): x is number => x !== null),
          attachments: a.attachments.map((x) => ({ id: x.id, kind: x.kind, originalName: x.originalName })),
        }}
      />
    </div>
  )
}
