import path from "path"
import { readFile } from "fs/promises"
import sharp from "sharp"

import { prisma } from "@/lib/prisma"
import {
  buildEmployeeSnapshot,
  employmentStatusText,
  formatLetterDate,
  getConfiguredSigner,
  getHrLetterSettings,
  lengthOfService,
  parseSnapshot,
  purposeLabel,
  addMonthsUtcDate,
} from "@/lib/hr-letter"
import { formatRupiahLetter, terbilang } from "@/lib/terbilang"
import type { HrLetterLanguageValue, HrLetterStatusValue } from "@/lib/hr-letter-labels"

// Data siap-cetak Surat Keterangan Kerja. Surat yang sudah terbit memakai data
// yang dibekukan saat terbit; selain itu (pratinjau) memakai data terkini.

export type SkkPrintData = {
  language: HrLetterLanguageValue
  status: HrLetterStatusValue
  isFinal: boolean
  watermark: string | null
  letterNumber: string | null
  dateLabel: string
  validityMonths: number
  validUntilLabel: string
  employeeRows: [string, string][]
  signerRows: [string, string][]
  purpose: string
  signerName: string
  signerTitle: string
  signature: Buffer | null
  letterhead: Buffer | null
  salary: { amountLabel: string; words: string | null } | null
}

const PUBLIC_UPLOADS = path.join(process.cwd(), "public", "uploads")

async function uploadImage(url: string | null | undefined): Promise<Buffer | null> {
  if (!url || !url.startsWith("/uploads/")) return null
  const abs = path.resolve(process.cwd(), "public", `.${url}`)
  if (!abs.startsWith(PUBLIC_UPLOADS + path.sep)) return null
  try {
    return await sharp(await readFile(abs), { failOn: "none" }).png().toBuffer()
  } catch {
    return null
  }
}

async function letterheadImage(): Promise<Buffer | null> {
  const s = await prisma.izinSettings.findUnique({ where: { id: 1 }, select: { letterheadUrl: true } })
  const url = s?.letterheadUrl
  if (!url || !url.startsWith("/")) return null
  const abs = path.resolve(process.cwd(), "public", `.${url}`)
  if (!abs.startsWith(path.join(process.cwd(), "public") + path.sep)) return null
  try {
    return await readFile(abs)
  } catch {
    return null
  }
}

const COMPANY = "Perumda BPR Bank Gresik"

export async function getSkkPrintData(publicId: string, opts: { salary?: number | null } = {}): Promise<SkkPrintData | null> {
  const letter = await prisma.hrLetter.findUnique({ where: { publicId } })
  if (!letter) return null
  const language = letter.language
  const en = language === "EN"
  const settings = await getHrLetterSettings()

  const issued = letter.status === "TERBIT" || (letter.status === "DIBATALKAN" && !!letter.letterNumber)
  const snapshot = (issued ? parseSnapshot(letter.snapshot) : null) ?? (await buildEmployeeSnapshot(letter.employeeId))
  if (!snapshot) return null

  // Penandatangan: yang dibekukan di surat, atau yang diatur saat ini (pratinjau).
  let signerName = letter.signerName
  let signerTitle = en ? letter.signerTitleEn : letter.signerTitle
  let signerEmployeeId = letter.signerEmployeeId
  if (!signerName) {
    const configured = await getConfiguredSigner(settings)
    signerName = configured?.name ?? "(penandatangan belum diatur)"
    signerTitle = en ? settings.signerTitleEn : settings.signerTitle
    signerEmployeeId = configured?.employeeId ?? null
  }
  signerTitle = signerTitle ?? (en ? settings.signerTitleEn : settings.signerTitle)

  const issuedAt = letter.issuedAt ?? new Date()
  const validUntil = letter.validUntil ?? addMonthsUtcDate(issuedAt, settings.validityMonths)
  // Surat terbit: masa berlaku dari tanggal yang tersimpan (pengaturan bisa berubah kemudian).
  const validityMonths =
    letter.validUntil && letter.issuedAt
      ? Math.max(
          1,
          (validUntil.getUTCFullYear() - issuedAt.getUTCFullYear()) * 12 + (validUntil.getUTCMonth() - issuedAt.getUTCMonth())
        )
      : settings.validityMonths

  const signature =
    letter.status === "TERBIT" && signerEmployeeId
      ? await uploadImage(
          (await prisma.employee.findUnique({ where: { id: signerEmployeeId }, select: { signatureUrl: true } }))?.signatureUrl
        )
      : null

  const start = new Date(`${snapshot.startDate}T00:00:00Z`)
  const employeeRows: [string, string][] = en
    ? [
        ["Name", snapshot.fullName],
        ["Employee ID", snapshot.employeeNumber],
        ["Position", snapshot.position],
        ["Division", snapshot.department],
        ["Employment Status", employmentStatusText(snapshot.employmentStatus, "EN")],
        ["Date of Joining", formatLetterDate(start, "EN", { utc: true })],
        ["Length of Service", lengthOfService(snapshot.startDate, issuedAt, "EN")],
      ]
    : [
        ["Nama", snapshot.fullName],
        ["NIP", snapshot.employeeNumber],
        ["Jabatan", snapshot.position],
        ["Bagian", snapshot.department],
        ["Status Kepegawaian", employmentStatusText(snapshot.employmentStatus, "ID")],
        ["Tanggal Mulai Bekerja", formatLetterDate(start, "ID", { utc: true })],
        ["Masa Kerja", lengthOfService(snapshot.startDate, issuedAt, "ID")],
      ]
  const signerRows: [string, string][] = en
    ? [
        ["Name", signerName],
        ["Position", signerTitle],
        ["Company", COMPANY],
      ]
    : [
        ["Nama", signerName],
        ["Jabatan", signerTitle],
        ["Instansi", COMPANY],
      ]

  const salary =
    opts.salary && opts.salary > 0
      ? en
        ? { amountLabel: `IDR ${Math.round(opts.salary).toLocaleString("en-US")}`, words: null }
        : { amountLabel: formatRupiahLetter(opts.salary), words: terbilang(opts.salary) }
      : null

  return {
    language,
    status: letter.status,
    isFinal: letter.status === "TERBIT",
    watermark: letter.status === "TERBIT" ? null : letter.status === "DIBATALKAN" ? (en ? "VOID" : "DIBATALKAN") : en ? "DRAFT" : "DRAF",
    letterNumber: letter.letterNumber,
    dateLabel: formatLetterDate(issuedAt, language),
    validityMonths,
    validUntilLabel: formatLetterDate(validUntil, language, { utc: true }),
    employeeRows,
    signerRows,
    purpose: purposeLabel(letter.purposeKey, letter.purposeText, language),
    signerName,
    signerTitle,
    signature,
    letterhead: await letterheadImage(),
    salary,
  }
}
