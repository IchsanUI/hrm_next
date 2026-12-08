import { createReadStream, statSync } from "fs"
import { Readable } from "stream"

import { NextResponse } from "next/server"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { canManageAnnouncement } from "@/lib/announcement-access"
import { resolveAnnouncementFile } from "@/lib/announcement-storage"

// Lampiran pengumuman: hanya pengelola atau penerima pengumuman yang masih terbit.
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const id = Number((await params).id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 })
  const attachment = await prisma.announcementAttachment.findUnique({
    where: { id },
    include: { announcement: { select: { id: true, status: true, createdByUserId: true } } },
  })
  const notFound = NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 })
  if (!attachment) return notFound

  if (!canManageAnnouncement(session.user, attachment.announcement)) {
    if (attachment.announcement.status !== "TERBIT") return notFound
    const recipient = await prisma.announcementRecipient.findUnique({
      where: { announcementId_userId: { announcementId: attachment.announcement.id, userId: Number(session.user.id) } },
      select: { id: true },
    })
    if (!recipient) return notFound
  }

  const filePath = resolveAnnouncementFile(attachment.storedName)
  if (!filePath) return NextResponse.json({ error: "Berkas tidak ditemukan di server." }, { status: 404 })

  const download = new URL(request.url).searchParams.get("download") === "1"
  const safeName = attachment.originalName.replace(/["\\\r\n]/g, "_")
  const stream = Readable.toWeb(createReadStream(filePath)) as ReadableStream
  return new NextResponse(stream, {
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(attachment.originalName)}`,
      "Content-Length": String(statSync(filePath).size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
