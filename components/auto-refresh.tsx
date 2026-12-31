"use client"

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react"
import { usePathname, useRouter } from "next/navigation"
import { RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"

// Refresh otomatis yang HEMAT request:
// - Hanya berjalan selama halaman ini terbuka DAN terlihat. Pindah menu
//   (komponen di-unmount), pindah tab browser, atau jendela diminimalkan
//   → tidak ada request sama sekali. Saat kembali ke tab, data langsung
//   disegarkan sekali bila sudah lewat interval, lalu hitung mundur lanjut.
// - Pengguna memilih Otomatis/Manual; pilihannya diingat per halaman di
//   browser itu (localStorage). Manual = cuma lewat tombol Muat Ulang —
//   berguna saat menelusuri tabel halaman ke-2 dst., karena data yang
//   berubah membuat tabel kembali ke halaman 1 (components/data-table.tsx).

const PREF_EVENT = "auto-refresh-pref-change"

function subscribeVisibility(callback: () => void) {
  document.addEventListener("visibilitychange", callback)
  return () => document.removeEventListener("visibilitychange", callback)
}
const isPageVisible = () => document.visibilityState === "visible"

function subscribePref(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener(PREF_EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(PREF_EVENT, callback)
  }
}

export function AutoRefresh({ intervalSeconds = 5 }: { intervalSeconds?: number }) {
  const router = useRouter()
  const routerRef = useRef(router)
  const pathname = usePathname()
  const storageKey = `auto-refresh:${pathname}`

  const visible = useSyncExternalStore(subscribeVisibility, isPageVisible, () => true)
  const auto = useSyncExternalStore(
    subscribePref,
    () => localStorage.getItem(storageKey) !== "manual",
    () => true
  )
  const running = auto && visible

  const [secondsLeft, setSecondsLeft] = useState(intervalSeconds)
  const [isPending, startTransition] = useTransition()
  const lastRefreshAt = useRef(0)

  useEffect(() => {
    routerRef.current = router
  }, [router])

  const refresh = useCallback(() => {
    lastRefreshAt.current = Date.now()
    setSecondsLeft(intervalSeconds)
    startTransition(() => routerRef.current.refresh())
  }, [intervalSeconds])

  useEffect(() => {
    lastRefreshAt.current = Date.now() // data awal baru saja dirender server
  }, [])

  // Hitung mundur — cuma berdetak saat mode Otomatis & tab terlihat.
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setSecondsLeft((prev) => Math.max(prev - 1, 0)), 1000)
    return () => clearInterval(timer)
  }, [running])

  useEffect(() => {
    if (!running || secondsLeft !== 0) return
    const id = setTimeout(refresh, 0)
    return () => clearTimeout(id)
  }, [running, secondsLeft, refresh])

  // Kembali ke tab (atau baru menyalakan Otomatis) setelah datanya basi →
  // segarkan sekali saat itu juga, tanpa menunggu hitung mundur penuh.
  useEffect(() => {
    if (!running) return
    if (Date.now() - lastRefreshAt.current < intervalSeconds * 1000) return
    const id = setTimeout(refresh, 0)
    return () => clearTimeout(id)
  }, [running, intervalSeconds, refresh])

  function setAuto(next: boolean) {
    if (next) localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, "manual")
    window.dispatchEvent(new Event(PREF_EVENT))
    setSecondsLeft(intervalSeconds)
  }

  const statusText = !auto
    ? "Mode manual"
    : !visible
      ? "Dijeda (tab tidak aktif)"
      : `Refresh otomatis dalam ${secondsLeft}d`

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
      <RefreshCw
        className={running || isPending ? "size-3.5 animate-spin [animation-duration:3s]" : "size-3.5"}
      />
      <span>{statusText}</span>
      <label className="flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-1">
        <Switch checked={auto} onCheckedChange={setAuto} aria-label="Refresh otomatis" />
        Otomatis
      </label>
      <Button type="button" variant="outline" size="sm" className="h-7 px-2" disabled={isPending} onClick={refresh}>
        <RefreshCw className={isPending ? "size-3.5 animate-spin" : "size-3.5"} />
        {isPending ? "Memuat..." : "Muat Ulang"}
      </Button>
    </div>
  )
}
