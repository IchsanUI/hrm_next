import { prisma } from "@/lib/prisma"
import { FEATURE_BY_KEY, type FeatureLockMap, type LockedStatus } from "@/lib/feature-registry"

// Status penonaktifan fitur (docs/prd-penonaktifan-fitur.md). Dibaca di
// setiap halaman pegawai & di proxy, jadi disimpan di cache memori singkat
// (TTL) dan dibuang begitu SuperAdmin mengubahnya. TTL tetap dipakai karena
// proxy bisa berjalan di modul terpisah dari server action yang membuang cache.
const CACHE_TTL_MS = 10_000

declare global {
  var __featureLockCache: { at: number; locks: FeatureLockMap } | undefined
}

export function invalidateFeatureLocks() {
  globalThis.__featureLockCache = undefined
}

export async function getFeatureLocks(): Promise<FeatureLockMap> {
  const cached = globalThis.__featureLockCache
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.locks

  let rows: Awaited<ReturnType<typeof prisma.featureFlag.findMany>> = []
  try {
    rows = await prisma.featureFlag.findMany({ where: { status: { not: "AKTIF" } } })
  } catch (err) {
    // Gagal membaca = jangan mengunci apa pun (fitur tetap jalan normal).
    console.error("Gagal membaca status fitur:", err)
    return {}
  }
  const locks: FeatureLockMap = {}
  for (const r of rows) {
    const def = FEATURE_BY_KEY.get(r.key)
    if (!def) continue // fitur sudah dihapus dari daftar
    locks[r.key] = {
      key: r.key,
      label: def.label,
      status: r.status as LockedStatus,
      message: r.message,
      availableText: r.availableText,
      activateAt: r.activateAt ? r.activateAt.toISOString() : null,
    }
  }
  globalThis.__featureLockCache = { at: Date.now(), locks }
  return locks
}

// Kunci yang berlaku untuk pengguna ini — SuperAdmin selalu lolos (untuk menguji).
export async function getFeatureLocksFor(user: { role?: string } | undefined | null): Promise<FeatureLockMap> {
  if (!user || user.role === "SUPER_ADMIN") return {}
  return getFeatureLocks()
}

export async function isFeatureLockedFor(key: string, user: { role?: string } | undefined | null) {
  return !!(await getFeatureLocksFor(user))[key]
}
