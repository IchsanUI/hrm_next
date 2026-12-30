"use client"

import { useState, useSyncExternalStore, useTransition } from "react"
import { Fingerprint, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { browserSupportsWebAuthn, startRegistration } from "@simplewebauthn/browser"

import {
  deletePasskeyAction,
  finishPasskeyRegistrationAction,
  startPasskeyRegistrationAction,
} from "@/server/actions/passkey"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export type PasskeyRow = {
  id: number
  name: string
  createdAt: string
  lastUsedAt: string | null
  synced: boolean
}

const noopSubscribe = () => () => {}

// Tebakan nama perangkat untuk isian awal — pegawai bebas menggantinya.
function guessDeviceName() {
  if (typeof navigator === "undefined") return ""
  const ua = navigator.userAgent
  if (/iPhone/i.test(ua)) return "iPhone"
  if (/iPad/i.test(ua)) return "iPad"
  if (/Android/i.test(ua)) return "HP Android"
  if (/Windows/i.test(ua)) return "Laptop/PC Windows"
  if (/Macintosh/i.test(ua)) return "Mac"
  return "Perangkat saya"
}

export function PasskeySettingsCard({
  passkeys,
  featureEnabled,
}: {
  passkeys: PasskeyRow[]
  featureEnabled: boolean
}) {
  const supported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true)
  const [addOpen, setAddOpen] = useState(false)
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<PasskeyRow | null>(null)
  const [isPending, startTransition] = useTransition()

  function openAdd() {
    setPassword("")
    setName(guessDeviceName())
    setAddOpen(true)
  }

  function handleAdd() {
    if (!password) {
      toast.error("Masukkan password Anda saat ini.")
      return
    }
    if (!name.trim()) {
      toast.error("Beri nama passkey ini.")
      return
    }
    startTransition(async () => {
      const start = await startPasskeyRegistrationAction(password)
      if ("error" in start) {
        toast.error(start.error)
        return
      }
      let response
      try {
        response = await startRegistration({ optionsJSON: start.options })
      } catch (e) {
        const err = e as Error
        toast.error(
          err.name === "InvalidStateError"
            ? "Perangkat ini sudah punya passkey untuk akun Anda."
            : err.name === "NotAllowedError"
              ? "Pendaftaran passkey dibatalkan."
              : "Perangkat ini tidak bisa membuat passkey."
        )
        return
      }
      const result = await finishPasskeyRegistrationAction(start.challengeId, response, name)
      if ("error" in result) {
        toast.error(result.error)
        return
      }
      toast.success("Passkey berhasil ditambahkan. Lain kali Anda bisa masuk dengan passkey.")
      setAddOpen(false)
    })
  }

  function handleDelete() {
    if (!deleteTarget) return
    const target = deleteTarget
    startTransition(async () => {
      const result = await deletePasskeyAction(target.id)
      if ("error" in result) {
        toast.error(result.error)
        return
      }
      toast.success(`Passkey "${target.name}" dihapus.`)
      setDeleteTarget(null)
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="size-4" />
          Passkey
        </CardTitle>
        <CardDescription>
          Masuk tanpa mengetik password — cukup sidik jari, Face ID, atau PIN layar perangkat Anda. Password tetap
          bisa dipakai sebagai cadangan.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!featureEnabled ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
            Fitur passkey sedang dinonaktifkan oleh Super Admin. Passkey yang sudah terdaftar tetap tersimpan, tetapi
            belum bisa dipakai untuk masuk.
          </p>
        ) : !supported ? (
          <p className="rounded-md border p-3 text-sm text-muted-foreground">
            Browser ini belum mendukung passkey. Gunakan Chrome, Edge, atau Safari versi terbaru.
          </p>
        ) : null}

        {passkeys.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada passkey terdaftar.</p>
        ) : (
          <ul className="grid gap-2">
            {passkeys.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                    {p.name}
                    {p.synced ? <Badge variant="secondary">Tersinkron</Badge> : null}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Ditambahkan {p.createdAt} · {p.lastUsedAt ? `terakhir dipakai ${p.lastUsedAt}` : "belum pernah dipakai"}
                  </p>
                </div>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label={`Hapus passkey ${p.name}`}
                  disabled={isPending}
                  onClick={() => setDeleteTarget(p)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}

        <div>
          <Button variant="outline" disabled={!featureEnabled || !supported || isPending} onClick={openAdd}>
            <Fingerprint className="size-4" />
            Tambah Passkey
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Sebaiknya daftarkan di HP atau laptop pribadi, bukan PC yang dipakai bergantian.
        </p>
      </CardContent>

      <Dialog open={addOpen} onOpenChange={(open) => !isPending && setAddOpen(open)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Tambah Passkey</DialogTitle>
            <DialogDescription>
              Konfirmasi password Anda, lalu ikuti permintaan sidik jari, Face ID, atau PIN layar di perangkat ini.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="passkey-password">Password Saat Ini</Label>
              <PasswordInput
                id="passkey-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                disabled={isPending}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="passkey-name">Nama Passkey</Label>
              <Input
                id="passkey-name"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
                placeholder="mis. HP Android"
                disabled={isPending}
              />
              <p className="text-xs text-muted-foreground">Supaya mudah dikenali di daftar passkey Anda.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={isPending} onClick={() => setAddOpen(false)}>
              Batal
            </Button>
            <Button disabled={isPending} onClick={handleAdd}>
              {isPending ? "Memproses..." : "Lanjutkan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && !isPending && setDeleteTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus passkey?</DialogTitle>
            <DialogDescription>
              Passkey &quot;{deleteTarget?.name}&quot; tidak bisa dipakai lagi untuk masuk. Anda masih bisa masuk
              dengan password.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={isPending} onClick={() => setDeleteTarget(null)}>
              Batal
            </Button>
            <Button variant="destructive" disabled={isPending} onClick={handleDelete}>
              {isPending ? "Menghapus..." : "Hapus"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
