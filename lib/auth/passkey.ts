import { randomBytes } from "node:crypto"

import { prisma } from "@/lib/prisma"

// Passkey (WebAuthn) — konfigurasi Relying Party, saklar fitur, dan
// challenge sekali pakai. Dipakai server/actions/passkey.ts (pendaftaran &
// opsi login) dan provider "passkey" di auth.ts (verifikasi login).
//
// RP ID = domain tempat passkey terikat. Diambil dari NEXTAUTH_URL (atau
// AUTH_URL), bisa ditimpa PASSKEY_RP_ID/PASSKEY_ORIGIN. Passkey HANYA bisa
// dipakai di domain ini — HRIS yang dibuka lewat alamat IP/domain lain
// tidak akan menemukan passkey-nya. `localhost` diizinkan browser tanpa
// HTTPS untuk pengembangan.
export const PASSKEY_RP_NAME = "HRIS Bank Gresik"
export const PASSKEY_CHALLENGE_TTL_MS = 5 * 60_000
export const MAX_PASSKEYS_PER_USER = 10

export function getPasskeyRelyingParty(): { rpID: string; origin: string } {
  const base = process.env.PASSKEY_ORIGIN ?? process.env.NEXTAUTH_URL ?? process.env.AUTH_URL ?? "http://localhost:3000"
  const url = new URL(base)
  return {
    rpID: process.env.PASSKEY_RP_ID ?? url.hostname,
    origin: url.origin,
  }
}

export async function isPasskeyEnabled(): Promise<boolean> {
  const settings = await prisma.passkeySettings.findUnique({ where: { id: 1 }, select: { enabled: true } })
  return settings?.enabled ?? false
}

// User handle WebAuthn — stabil per akun (bukan acak per passkey) supaya
// perangkat yang sama menimpa passkey lama akun ini, bukan menumpuk. Bukan
// data pribadi: cuma ID internal.
export function passkeyUserHandle(userId: number) {
  return new TextEncoder().encode(`hris-user-${userId}`)
}

export async function createPasskeyChallenge(
  challenge: string,
  purpose: "register" | "login",
  userId: number | null
) {
  const now = new Date()
  // Bersihkan challenge kedaluwarsa (yang ditinggal: dialog ditutup, batal).
  await prisma.passkeyChallenge.deleteMany({ where: { expiresAt: { lt: now } } })
  const id = randomBytes(24).toString("base64url")
  await prisma.passkeyChallenge.create({
    data: { id, challenge, purpose, userId, expiresAt: new Date(now.getTime() + PASSKEY_CHALLENGE_TTL_MS) },
  })
  return id
}

// Ambil SEKALIGUS hapus — challenge tidak bisa dipakai dua kali (replay).
export async function consumePasskeyChallenge(id: string, purpose: "register" | "login") {
  const row = await prisma.passkeyChallenge.findUnique({ where: { id } })
  if (!row) return null
  // deleteMany + cek count: kalau dua request memakai challenge yang sama
  // bersamaan, cuma satu yang berhasil menghapus — yang lain ditolak.
  const deleted = await prisma.passkeyChallenge.deleteMany({ where: { id } })
  if (deleted.count === 0) return null
  if (row.purpose !== purpose || row.expiresAt.getTime() < Date.now()) return null
  return row
}

export function parseTransports(value: string | null): string[] | undefined {
  return value ? value.split(",").filter(Boolean) : undefined
}

function formatPasskeyDate(date: Date) {
  return date.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })
}

// Daftar passkey milik satu akun untuk kartu Pengaturan Akun.
export async function getPasskeyRows(userId: number) {
  const rows = await prisma.passkeyCredential.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, createdAt: true, lastUsedAt: true, deviceType: true },
  })
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    createdAt: formatPasskeyDate(r.createdAt),
    lastUsedAt: r.lastUsedAt ? formatPasskeyDate(r.lastUsedAt) : null,
    synced: r.deviceType === "multiDevice",
  }))
}
