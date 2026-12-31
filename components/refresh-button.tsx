"use client"

import { useTransition } from "react"
import { useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"

// Muat ulang data halaman HANYA saat diklik — pengganti AutoRefresh untuk
// halaman berat (mis. Dashboard Super Admin) supaya server tidak dibebani
// query agregat berkala selama tab dibiarkan terbuka. `updatedAt` = jam data
// terakhir dirender server (ikut berubah setelah dimuat ulang).
export function RefreshButton({ updatedAt }: { updatedAt: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span>Diperbarui {updatedAt}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-7 px-2"
        disabled={isPending}
        onClick={() => startTransition(() => router.refresh())}
      >
        <RefreshCw className={isPending ? "size-3.5 animate-spin" : "size-3.5"} />
        {isPending ? "Memuat..." : "Muat Ulang"}
      </Button>
    </div>
  )
}
