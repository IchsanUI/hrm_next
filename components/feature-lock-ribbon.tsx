"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Lock } from "lucide-react"

import { FEATURE_STATUS_LABEL, lockForPath, type FeatureLockMap } from "@/lib/feature-registry"

// Pita untuk SuperAdmin yang membuka fitur yang sedang nonaktif bagi pegawai
// (SuperAdmin tetap bisa masuk untuk menguji). Pegawai tidak pernah sampai ke
// halaman fiturnya, jadi pita ini hanya dirender untuk SuperAdmin.
export function FeatureLockRibbon({ locks }: { locks: FeatureLockMap }) {
  const pathname = usePathname()
  const lock = lockForPath(locks, pathname)
  if (!lock) return null
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-amber-500/30 bg-amber-100 px-4 py-2 text-sm text-amber-900 sm:px-6 dark:bg-amber-500/15 dark:text-amber-200">
      <Lock className="size-4 shrink-0" />
      <span>
        Fitur <strong>{lock.label}</strong> sedang nonaktif untuk pegawai ({FEATURE_STATUS_LABEL[lock.status]}). Anda melihatnya sebagai
        SuperAdmin.
      </span>
      <Link href="/admin/monitoring-system/pengaturan-fitur" className="font-medium underline underline-offset-2">
        Pengaturan Fitur
      </Link>
    </div>
  )
}
