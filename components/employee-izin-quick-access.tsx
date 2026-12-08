import Link from "next/link"
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  Clock,
  LogOut,
  MoreHorizontal,
  Stethoscope,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { QuickAccessItem } from "@/lib/employee-dashboard-stats"

// Semua tile sama dengan kartu profil di atasnya: latar gelap solid (bg-sidebar),
// chip ikon & angka hijau terang (sidebar-primary), teks putih.
const CARD = "border-0 bg-sidebar text-white shadow-md shadow-black/10 hover:shadow-lg hover:shadow-black/20"

const TILE_STYLE: Record<
  string,
  { icon: LucideIcon; card: string; chip: string; value: string }
> = {
  lembur: {
    icon: Clock,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
  terlambat: {
    icon: AlertTriangle,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
  pulang_cepat: {
    icon: Briefcase,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
  sakit: {
    icon: Stethoscope,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
  meninggalkan_kantor: {
    icon: LogOut,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
  lainnya: {
    icon: MoreHorizontal,
    card: CARD,
    chip: "bg-sidebar-primary text-sidebar",
    value: "text-sidebar-primary",
  },
}

export function EmployeeIzinQuickAccess({ items }: { items: QuickAccessItem[] }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 2xl:grid-cols-6">
      {items.map((item) => {
        const style = TILE_STYLE[item.key]
        const Icon = style?.icon ?? Clock
        return (
          <Link
            key={item.key}
            href={item.href}
            className={cn(
              "group flex flex-col justify-center rounded-xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm",
              style?.card
            )}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-lg",
                  style?.chip
                )}
              >
                <Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{item.label}</p>
                <p className="truncate text-xs text-white/60">
                  {item.count !== null ? "pengajuan bulan ini" : "Lihat jenis lainnya"}
                </p>
              </div>
              {item.count !== null ? (
                <span className={cn("shrink-0 text-3xl font-semibold leading-none tabular-nums", style?.value)}>
                  {item.count}
                </span>
              ) : (
                <ArrowUpRight className="size-4 shrink-0 text-white/50 transition-colors group-hover:text-white" />
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}
