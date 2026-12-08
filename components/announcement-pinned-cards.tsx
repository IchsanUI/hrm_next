import Link from "next/link"
import { Megaphone } from "lucide-react"

import { getPinnedAnnouncements, announcementExcerpt } from "@/lib/announcement"
import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { AnnouncementCategoryBadge } from "@/components/announcement-body"

// Pengumuman "Penting" yang disematkan di atas dashboard sampai dibaca/berakhir.
export async function AnnouncementPinnedCards({ userId }: { userId: number }) {
  const rows = await getPinnedAnnouncements(userId).catch(() => [])
  if (rows.length === 0) return null
  return (
    <div className="grid gap-3">
      {rows.map(({ announcement: a }) => (
        <Link
          key={a.publicId}
          href={`/pegawai/pengumuman/${a.publicId}`}
          className="flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 p-4 transition-colors hover:bg-primary/10"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Megaphone className="size-4.5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <AnnouncementCategoryBadge category={a.category as AnnouncementCategoryValue} />
              <span className="text-[11px] text-muted-foreground">
                {a.senderUnit}
                {a.publishedAt ? ` · ${a.publishedAt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}` : ""}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold">{a.title}</p>
            <p className="line-clamp-2 text-xs text-muted-foreground">{announcementExcerpt(a.body, 200)}</p>
          </div>
          <span className="hidden shrink-0 self-center text-xs font-medium text-primary sm:block">Baca →</span>
        </Link>
      ))}
    </div>
  )
}
