import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { canManageAnnouncements, categoriesAllowedFor, defaultSenderUnit } from "@/lib/announcement-access"
import { ANNOUNCEMENT_TEMPLATES } from "@/lib/announcement-templates"
import { getRemainingAnnouncementQuota } from "@/lib/announcement"
import { loadAnnouncementAudienceOptions } from "@/lib/announcement"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementForm } from "@/components/announcement-form"

export default async function BuatPengumumanPage() {
  const session = await auth()
  if (!canManageAnnouncements(session?.user)) redirect("/admin/dashboard")
  const [{ departments, employees }, quotaRemaining] = await Promise.all([
    loadAnnouncementAudienceOptions(),
    getRemainingAnnouncementQuota(session!.user),
  ])
  const allowed = categoriesAllowedFor(session?.user)

  return (
    <div className="grid gap-4">
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Pengumuman", href: "/admin/pengumuman" },
          { label: "Buat Pengumuman" },
        ]}
      />
      <h1 className="text-2xl font-semibold">Buat Pengumuman</h1>
      <AnnouncementForm
        departments={departments}
        employees={employees}
        categories={allowed}
        templates={ANNOUNCEMENT_TEMPLATES.filter((t) => allowed.includes(t.category))}
        quotaRemaining={quotaRemaining}
        initial={{
          title: "",
          body: "",
          category: "UMUM",
          senderUnit: defaultSenderUnit(session?.user),
          linkUrl: "",
          expiresAt: "",
          scheduledAt: "",
          pinned: false,
          mustAcknowledge: false,
          audience: "SEMUA",
          departmentIds: [],
          employeeIds: [],
          attachments: [],
        }}
      />
    </div>
  )
}
