"use client"

import { useState, useTransition } from "react"
import { Fingerprint } from "lucide-react"
import { toast } from "sonner"

import { savePasskeySettingsAction } from "@/server/actions/passkey"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

export function PasskeyPolicyCard({
  enabled: initialEnabled,
  usersWithPasskey,
  rpID,
}: {
  enabled: boolean
  usersWithPasskey: number
  rpID: string
}) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      const result = await savePasskeySettingsAction(enabled)
      if ("error" in result) toast.error(result.error)
      else toast.success(enabled ? "Login dengan passkey diaktifkan." : "Login dengan passkey dinonaktifkan.")
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Fingerprint className="size-4" />
          Login dengan Passkey
        </CardTitle>
        <CardDescription>
          Pengguna bisa masuk memakai sidik jari, Face ID, atau PIN layar perangkatnya, tanpa password. Opsional —
          pengguna mendaftarkan passkey sendiri dari Pengaturan Akun. Login passkey tidak meminta kode 2FA lagi,
          tetapi password yang kedaluwarsa tetap wajib diganti.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
          <Label htmlFor="passkey-enabled" className="grid gap-0.5">
            <span>Aktifkan login dengan passkey</span>
            <span className="text-xs font-normal text-muted-foreground">
              Nonaktif = tombol passkey disembunyikan dari halaman login. Passkey yang sudah terdaftar tetap tersimpan.
            </span>
          </Label>
          <Switch id="passkey-enabled" checked={enabled} onCheckedChange={setEnabled} disabled={isPending} />
        </div>
        <p className="text-xs text-muted-foreground">
          {usersWithPasskey} akun sudah mendaftarkan passkey. Passkey terikat ke domain{" "}
          <span className="font-medium text-foreground">{rpID}</span> — tidak bisa dipakai bila HRIS dibuka lewat
          alamat lain.
        </p>
        <div>
          <Button onClick={handleSave} disabled={isPending || enabled === initialEnabled}>
            {isPending ? "Menyimpan..." : "Simpan"}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
