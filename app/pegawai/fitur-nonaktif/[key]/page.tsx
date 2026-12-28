import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft, Construction, Wrench } from "lucide-react"

import { auth } from "@/auth"
import { getFeatureLocks } from "@/lib/feature-flags"
import { FEATURE_BY_KEY, FEATURE_DEFAULT_MESSAGE } from "@/lib/feature-registry"
import { Breadcrumb } from "@/components/breadcrumb"

function formatSchedule(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

// Halaman keterangan fitur yang dinonaktifkan sementara (docs/prd-penonaktifan-fitur.md).
// Pegawai diarahkan ke sini dari menu, URL langsung, notifikasi, atau kartu dashboard.
export default async function FiturNonaktifPage({ params }: { params: Promise<{ key: string }> }) {
  const session = await auth()
  if (!session?.user) redirect("/login")

  const { key } = await params
  const def = FEATURE_BY_KEY.get(key)
  if (!def) notFound()

  const lock = (await getFeatureLocks())[key]
  // Sudah aktif lagi (atau link lama) → langsung ke fiturnya.
  if (!lock) redirect(def.paths[0])

  const maintenance = lock.status === "PEMELIHARAAN"
  const Icon = maintenance ? Wrench : Construction
  const availability = lock.activateAt
    ? `Aktif kembali ${formatSchedule(lock.activateAt)}`
    : lock.availableText
      ? `Perkiraan tersedia: ${lock.availableText}`
      : null

  return (
    <div className="grid gap-4">
      <Breadcrumb className="mb-0" items={[{ label: "Dashboard", href: "/pegawai/dashboard" }, { label: def.label }]} />

      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-4 py-10 text-center">
        <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Icon className="size-7" />
        </span>
        <div className="grid gap-2">
          <h1 className="text-xl font-semibold text-balance">
            {def.label} sedang {maintenance ? "dalam pemeliharaan" : "dalam pengembangan"}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {lock.message || FEATURE_DEFAULT_MESSAGE[lock.status]}
          </p>
          {availability ? <p className="text-sm font-medium">{availability}</p> : null}
        </div>
        <Link
          href="/pegawai/dashboard"
          className="mt-2 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ArrowLeft className="size-4" />
          Kembali ke Dashboard
        </Link>
      </div>
    </div>
  )
}
