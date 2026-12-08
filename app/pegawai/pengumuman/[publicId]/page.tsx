import Link from "next/link"
import { notFound, redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"
import { Breadcrumb } from "@/components/breadcrumb"
import { AnnouncementAttachments, AnnouncementBody, AnnouncementCategoryBadge } from "@/components/announcement-body"
import { ArrowLeft, Building2, CalendarDays, ExternalLink, Megaphone, Paperclip, PencilLine, UserRound } from "lucide-react"

function formatDateTime(d: Date | null) {
  return d ? d.toLocaleString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" }) : ""
}

export default async function DetailPengumumanPegawaiPage({ params }: { params: Promise<{ publicId: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  const { publicId } = await params

  const recipient = await prisma.announcementRecipient.findFirst({
    where: { userId: Number(session.user.id), announcement: { publicId, status: "TERBIT" } },
    include: { announcement: { include: { attachments: { orderBy: { id: "asc" } } } } },
  })
  if (!recipient) notFound()
  const a = recipient.announcement

  // Membuka pengumuman = sudah dibaca (konfirmasi wajib baca tetap lewat jendela).
  if (!recipient.readAt) {
    await prisma.announcementRecipient.update({ where: { id: recipient.id }, data: { readAt: new Date() } })
  }

  const info = [
    { icon: Building2, label: "Unit pengirim", value: a.senderUnit },
    { icon: UserRound, label: "Dikirim oleh", value: a.createdByName },
    { icon: CalendarDays, label: "Tanggal terbit", value: formatDateTime(a.publishedAt) },
    ...(a.editedAt ? [{ icon: PencilLine, label: "Terakhir diperbarui", value: formatDateTime(a.editedAt) }] : []),
  ]

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumb
          className="mb-0"
          items={[
            { label: "Dashboard", href: "/pegawai/dashboard" },
            { label: "Pengumuman", href: "/pegawai/pengumuman" },
            { label: a.title },
          ]}
        />
        <Link
          href="/pegawai/pengumuman"
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border bg-card px-3 text-sm font-medium shadow-xs transition-colors hover:bg-muted"
        >
          <ArrowLeft className="size-4" />
          Kembali
        </Link>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <article className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <header className="flex gap-4 border-b bg-gradient-to-br from-primary/10 via-primary/5 to-transparent px-5 py-6 sm:px-8">
            <span className="hidden size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm sm:flex">
              <Megaphone className="size-6" />
            </span>
            <div className="grid min-w-0 gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <AnnouncementCategoryBadge category={a.category as AnnouncementCategoryValue} />
                {a.editedAt ? (
                  <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] text-muted-foreground ring-1 ring-border">
                    Diperbarui
                  </span>
                ) : null}
              </div>
              <h1 className="text-xl leading-snug font-semibold text-balance sm:text-2xl">{a.title}</h1>
              <p className="text-xs text-muted-foreground">
                {a.senderUnit} · {formatDateTime(a.publishedAt)}
              </p>
            </div>
          </header>

          <div className="grid gap-6 px-5 py-6 sm:px-8 sm:py-7">
            <AnnouncementBody body={a.body} className="max-w-3xl text-[15px] leading-relaxed text-foreground/90" />
            {a.linkUrl ? (
              <a
                href={a.linkUrl}
                className="inline-flex h-9 w-fit items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                target={a.linkUrl.startsWith("/") ? undefined : "_blank"}
                rel="noopener noreferrer"
              >
                <ExternalLink className="size-4" />
                Buka tautan terkait
              </a>
            ) : null}
          </div>
        </article>

        <aside className="grid gap-4 lg:sticky lg:top-4">
          <section className="rounded-xl border bg-card shadow-sm">
            <h2 className="border-b px-5 py-3 text-sm font-semibold">Informasi</h2>
            <dl className="grid gap-4 px-5 py-4">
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

          {a.attachments.length ? (
            <section className="rounded-xl border bg-card shadow-sm">
              <h2 className="flex items-center gap-2 border-b px-5 py-3 text-sm font-semibold">
                <Paperclip className="size-4 text-primary" />
                Lampiran ({a.attachments.length})
              </h2>
              <div className="px-5 py-4">
                <AnnouncementAttachments attachments={a.attachments} />
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
