import Link from "next/link"
import { ChevronRight, Megaphone } from "lucide-react"

import { getPinnedAnnouncements, announcementExcerpt } from "@/lib/announcement"
import { ANNOUNCEMENT_CATEGORY_LABEL, type AnnouncementCategoryValue } from "@/lib/announcement-labels"

// Pengumuman "Penting" yang disematkan di atas dashboard sampai dibaca/berakhir.
// Sengaja berlatar SOLID warna utama (bukan soft) supaya langsung menarik
// perhatian pegawai. Urutan isi: judul → ringkasan → kategori/pengirim/tanggal.
export async function AnnouncementPinnedCards({ userId }: { userId: number }) {
  const rows = await getPinnedAnnouncements(userId).catch(() => [])
  if (rows.length === 0) return null
  return (
    <div className="grid gap-3">
      {rows.map(({ announcement: a }) => (
        <Link
          key={a.publicId}
          href={`/pegawai/pengumuman/${a.publicId}`}
          className="group flex items-start gap-3 rounded-xl bg-primary px-3.5 py-3 text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15">
            <Megaphone className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold leading-snug">{a.title}</p>
            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-primary-foreground/85">
              {announcementExcerpt(a.body, 200)}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center rounded-full bg-primary-foreground/20 px-1.5 py-px text-[10px] font-medium">
                {ANNOUNCEMENT_CATEGORY_LABEL[a.category as AnnouncementCategoryValue]}
              </span>
              <span className="text-[10px] text-primary-foreground/75">
                {a.senderUnit}
                {a.publishedAt
                  ? ` · ${a.publishedAt.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}`
                  : ""}
              </span>
              <span className="ml-auto inline-flex items-center gap-0.5 text-[11px] font-semibold sm:hidden">
                Baca selengkapnya
                <ChevronRight className="size-3" />
              </span>
            </div>
          </div>
          <span className="hidden shrink-0 items-center gap-1 self-center rounded-md bg-primary-foreground px-2.5 py-1 text-[11px] font-semibold text-primary transition-transform group-hover:translate-x-0.5 sm:inline-flex">
            Baca selengkapnya
            <ChevronRight className="size-3" />
          </span>
        </Link>
      ))}
    </div>
  )
}
