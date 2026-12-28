import Link from "next/link"
import { Lock } from "lucide-react"

import { FEATURE_MENU_LABEL, lockedPageHref, type FeatureLockInfo } from "@/lib/feature-registry"

// Kartu dashboard milik fitur yang dinonaktifkan sementara: tetap terlihat
// (redup, tidak bisa diklik) dengan label di tengah yang mengarah ke halaman
// keterangan. Tanpa kunci, anak dirender apa adanya.
export function FeatureLockOverlay({ lock, children }: { lock: FeatureLockInfo | null | undefined; children: React.ReactNode }) {
  if (!lock) return <>{children}</>
  return (
    <div className="relative">
      <div aria-hidden inert className="pointer-events-none opacity-40 blur-[1px] select-none">
        {children}
      </div>
      <Link
        href={lockedPageHref(lock.key)}
        className="absolute inset-0 flex items-center justify-center rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs font-medium shadow-sm">
          <Lock className="size-3.5 text-amber-600 dark:text-amber-400" />
          {lock.label} · {FEATURE_MENU_LABEL[lock.status]}
        </span>
      </Link>
    </div>
  )
}
