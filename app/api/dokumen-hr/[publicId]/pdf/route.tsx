import { NextResponse } from "next/server"
import { renderToBuffer } from "@react-pdf/renderer"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { getDocumentQr } from "@/lib/document-seal"
import { canManageSkk } from "@/lib/hr-letter"
import { getSkkPrintData } from "@/lib/hr-letter-print"
import { SkkPdf } from "@/lib/reports/hr-letter-skk-pdf"

// Unduh/pratinjau Surat Keterangan Kerja.
//  - HR (menu administrasi.skk) & SuperAdmin: semua surat, termasuk pratinjau
//    draf, dan boleh menambahkan keterangan penghasilan (?penghasilan=angka).
//  - Pegawai: surat miliknya yang sudah terbit.
//  - Penandatangan: pratinjau surat yang menunggu tanda tangannya.
export async function GET(request: Request, { params }: { params: Promise<{ publicId: string }> }) {
  const session = await auth()
  const user = session?.user
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { publicId } = await params
  const letter = await prisma.hrLetter.findUnique({
    where: { publicId },
    select: { id: true, status: true, employeeId: true, signerEmployeeId: true, letterNumber: true, language: true },
  })
  if (!letter) return NextResponse.json({ error: "Surat tidak ditemukan." }, { status: 404 })

  const manager = canManageSkk(user)
  const owner = !!user.employeeId && user.employeeId === letter.employeeId && letter.status === "TERBIT"
  const signer = !!user.employeeId && user.employeeId === letter.signerEmployeeId && letter.status === "MENUNGGU_TTD"
  if (!manager && !owner && !signer) {
    return NextResponse.json({ error: "Anda tidak punya akses ke surat ini." }, { status: 403 })
  }

  const url = new URL(request.url)
  const salaryParam = Number(url.searchParams.get("penghasilan") ?? "")
  const salary = manager && Number.isFinite(salaryParam) && salaryParam > 0 && salaryParam < 1e12 ? salaryParam : null

  const data = await getSkkPrintData(publicId, { salary })
  if (!data) return NextResponse.json({ error: "Data surat tidak lengkap." }, { status: 404 })

  const number = letter.letterNumber ?? publicId
  const qrCodeDataUrl = data.isFinal
    ? (
        await getDocumentQr(
          {
            sourceType: "HR_LETTER_SKK",
            sourceId: publicId,
            documentNumber: number,
            title: "Surat Keterangan Kerja",
            // Isi segel tanpa penghasilan: nominal hanya ada di cetakan HR.
            content: {
              letterNumber: letter.letterNumber,
              date: data.dateLabel,
              employee: data.employeeRows,
              purpose: data.purpose,
              validUntil: data.validUntilLabel,
            },
            summary: [
              { label: "Nomor", value: number },
              { label: "Tanggal", value: data.dateLabel },
              { label: "Nama", value: data.employeeRows[0]?.[1] ?? "-" },
            ],
            requestedById: Number(user.id),
          },
          { fallbackPayload: `${url.origin}/verifikasi/dokumen/${publicId}`, width: 200 }
        )
      ).dataUrl
    : null

  const buffer = await renderToBuffer(<SkkPdf data={data} qrCodeDataUrl={qrCodeDataUrl} />)

  await logActivity({
    userId: Number(user.id),
    username: user.username,
    action: "DOWNLOAD",
    entityType: "HrLetter",
    description: `${user.username} mengunduh Surat Keterangan Kerja ${number}${salary ? " (dengan keterangan penghasilan)" : ""}.`,
  })

  const fileName = `${letter.language === "EN" ? "Certificate of Employment" : "Surat Keterangan Kerja"} ${data.employeeRows[0]?.[1] ?? ""}`
    .replace(/[^\w .-]+/g, "")
    .trim()
  const download = url.searchParams.get("unduh") === "1"
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${fileName}.pdf"`,
      "Content-Length": String(buffer.length),
      "Cache-Control": "no-store, private",
    },
  })
}
