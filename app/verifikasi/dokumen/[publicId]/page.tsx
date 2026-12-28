import type { Metadata } from "next"
import Image from "next/image"
import { notFound } from "next/navigation"
import { connection } from "next/server"
import { CalendarDays, FileBadge, Hash, ShieldAlert, ShieldCheck, ShieldX, UserRound } from "lucide-react"

import { prisma } from "@/lib/prisma"
import { formatLetterDate, parseSnapshot } from "@/lib/hr-letter"
import { cn } from "@/lib/utils"

// Verifikasi keaslian Surat Keterangan Kerja lewat QR — boleh dibuka tanpa
// login oleh pihak luar (bank, kedutaan). Hanya menampilkan nomor, jenis,
// tanggal, nama, dan status (keputusan 22 Desember 2026, PRD bagian 12 no. 12).
export const metadata: Metadata = {
  title: "Verifikasi Dokumen · HRIS Bank Gresik",
  robots: { index: false, follow: false },
}

function todayWibIso() {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10)
}

export default async function VerifikasiDokumenPage({ params }: { params: Promise<{ publicId: string }> }) {
  await connection()
  const { publicId } = await params
  const letter = await prisma.hrLetter.findUnique({
    where: { publicId },
    select: { status: true, letterNumber: true, issuedAt: true, validUntil: true, snapshot: true, type: true },
  })
  // Hanya surat yang pernah terbit (bernomor) yang dapat diverifikasi.
  if (!letter || !letter.letterNumber || !letter.issuedAt || (letter.status !== "TERBIT" && letter.status !== "DIBATALKAN")) notFound()

  const snapshot = parseSnapshot(letter.snapshot)
  const todayWib = todayWibIso()
  const expired = letter.status === "TERBIT" && !!letter.validUntil && letter.validUntil.toISOString().slice(0, 10) < todayWib
  const state =
    letter.status === "DIBATALKAN"
      ? { icon: ShieldX, title: "Dokumen Dibatalkan", text: "Surat ini telah dibatalkan oleh penerbit dan tidak berlaku.", tone: "red" as const }
      : expired
        ? { icon: ShieldAlert, title: "Masa Berlaku Habis", text: "Surat ini asli, tetapi masa berlakunya sudah berakhir.", tone: "amber" as const }
        : { icon: ShieldCheck, title: "Dokumen Sah", text: "Surat ini asli dan diterbitkan oleh Perumda BPR Bank Gresik.", tone: "green" as const }
  const Icon = state.icon

  const rows = [
    { icon: Hash, label: "Nomor", value: letter.letterNumber },
    { icon: FileBadge, label: "Jenis", value: "Surat Keterangan Kerja" },
    { icon: CalendarDays, label: "Tanggal terbit", value: formatLetterDate(letter.issuedAt, "ID") },
    { icon: UserRound, label: "Nama", value: snapshot?.fullName ?? "-" },
  ]

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/40 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-3">
          <Image src="/LogoSystem.png" alt="Logo" width={40} height={40} />
          <div className="leading-tight">
            <p className="font-bold">HRIS</p>
            <p className="text-xs text-muted-foreground">Perumda BPR Bank Gresik</p>
          </div>
        </div>
        <article className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <header
            className={cn(
              "flex flex-col items-center gap-2 border-b px-6 py-7 text-center",
              state.tone === "green" && "bg-emerald-500/10",
              state.tone === "amber" && "bg-amber-500/10",
              state.tone === "red" && "bg-red-500/10"
            )}
          >
            <span
              className={cn(
                "flex size-14 items-center justify-center rounded-full text-white",
                state.tone === "green" && "bg-emerald-600",
                state.tone === "amber" && "bg-amber-500",
                state.tone === "red" && "bg-red-600"
              )}
            >
              <Icon className="size-7" />
            </span>
            <h1 className="text-lg font-semibold">{state.title}</h1>
            <p className="text-sm text-muted-foreground">{state.text}</p>
          </header>
          <dl className="grid gap-4 px-6 py-5">
            {rows.map((r) => (
              <div key={r.label} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <r.icon className="size-4" />
                </span>
                <div className="min-w-0 leading-tight">
                  <dt className="text-xs text-muted-foreground">{r.label}</dt>
                  <dd className="mt-0.5 text-sm font-medium break-words">{r.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </article>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Pastikan data di atas sama dengan surat yang Anda terima. Hubungi Bagian SDM Bank Gresik bila ada perbedaan.
        </p>
      </div>
    </main>
  )
}
