"use client"

import { useActionState, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react"
import Script from "next/script"
import { Fingerprint, KeyRound } from "lucide-react"
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser"

import { loginAction } from "@/server/actions/auth"
import { passkeyLoginAction, startPasskeyLoginAction } from "@/server/actions/passkey"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent } from "@/components/ui/dialog"

type TurnstileRenderOptions = {
  sitekey: string
  theme?: "light" | "dark" | "auto"
  size?: "normal" | "compact" | "flexible"
  appearance?: "always" | "execute" | "interaction-only"
  language?: string
  callback?: (token: string) => void
  "timeout-callback"?: () => void
  "error-callback"?: () => void
  "expired-callback"?: () => void
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileRenderOptions) => string
      remove: (widgetId: string) => void
    }
  }
}

// Berapa lama nunggu window.turnstile muncul sebelum dianggap gagal load
// (mis. diblokir ad-blocker/firewall kantor, atau koneksi lambat) —
// setelah ini tombol "Muat ulang" ditampilkan.
const TURNSTILE_LOAD_TIMEOUT_MS = 10_000

// Render EKSPLISIT (bukan implisit lewat attribute data-sitekey) — sengaja,
// karena render implisit cuma nge-scan DOM SEKALI saat script Cloudflare-nya
// pertama kali load. Kalau <LoginForm> ini di-mount ulang secara client-side
// (mis. navigasi balik ke /login tanpa full page reload) TANPA script-nya
// ikut di-load ulang, div baru itu tidak pernah ke-render — inilah kenapa
// widget-nya kadang "tidak muncul otomatis". Render eksplisit ngecek
// window.turnstile langsung tiap kali komponen ini mount, jadi selalu
// konsisten apa pun histori navigasinya.
function TurnstileWidget({ onVerifiedChange }: { onVerifiedChange: (verified: boolean) => void }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    let widgetId: string | null = null
    const deadline = Date.now() + TURNSTILE_LOAD_TIMEOUT_MS
    // Tanpa site key (mis. dev tanpa .env Turnstile) server melewati captcha,
    // jadi tombol tidak boleh terkunci selamanya.
    if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) onVerifiedChange(true)

    function tryRender() {
      if (cancelled || !containerRef.current) return
      if (window.turnstile) {
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
          theme: "light",
          size: "flexible",
          appearance: "always",
          language: "id",
          // Tombol Masuk baru aktif setelah Cloudflare selesai memverifikasi,
          // supaya submit sebelum token siap (yang pasti ditolak server) tidak terjadi.
          callback: () => {
            setLoadFailed(false)
            onVerifiedChange(true)
          },
          "error-callback": () => {
            onVerifiedChange(false)
            setLoadFailed(true)
          },
          "expired-callback": () => {
            onVerifiedChange(false)
            setLoadFailed(true)
          },
          "timeout-callback": () => onVerifiedChange(false),
        })
        return
      }
      if (Date.now() > deadline) {
        setLoadFailed(true)
        return
      }
      setTimeout(tryRender, 150)
    }
    tryRender()

    return () => {
      cancelled = true
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="overflow-hidden rounded-md border border-border">
      {/* Widget Cloudflare Turnstile — otomatis bikin hidden input
          "cf-turnstile-response" begitu verifikasi captcha selesai, ikut
          terkirim sebagai bagian FormData karena container ini ada di
          dalam <form>. Diverifikasi ulang di server (loginAction), token
          dari sini tidak pernah dipercaya mentah-mentah. */}
      <div ref={containerRef} className="block leading-[0]" />
      {loadFailed ? (
        <p className="text-xs text-destructive">
          Verifikasi keamanan gagal dimuat (cek koneksi internet/ad-blocker).{" "}
          <button
            type="button"
            className="underline underline-offset-2"
            onClick={() => window.location.reload()}
          >
            Muat ulang halaman
          </button>
        </p>
      ) : null}
    </div>
  )
}

// Berapa kali kode 2FA boleh salah di modal ini sebelum form ditutup dan
// dikembalikan ke login awal (username/password kosong lagi). Ini murni
// UX (biar user tidak "terjebak" di modal), BUKAN pengganti lockout akun
// yang sungguhan — itu tetap ditangani server (MAX_PASSWORD_FAILURES = 5,
// lihat lib/auth/login-security.ts).
const MAX_MODAL_ATTEMPTS = 3

function OtpBoxes({
  value,
  onChange,
  disabled,
  onComplete,
}: {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  onComplete?: () => void
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const digits = value.padEnd(6, " ").split("").slice(0, 6)

  function setDigit(index: number, char: string) {
    const next = digits.slice()
    next[index] = char || " "
    const joined = next.join("").trimEnd()
    onChange(joined)
    return joined
  }

  function handleChange(index: number, raw: string) {
    const char = raw.replace(/\D/g, "").slice(-1)
    const joined = setDigit(index, char)
    if (char && index < 5) refs.current[index + 1]?.focus()
    if (joined.length === 6 && !joined.includes(" ")) onComplete?.()
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index]?.trim() && index > 0) {
      refs.current[index - 1]?.focus()
    }
  }

  function handlePaste(e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6)
    if (!pasted) return
    e.preventDefault()
    onChange(pasted)
    refs.current[Math.min(pasted.length, 5)]?.focus()
    if (pasted.length === 6) onComplete?.()
  }

  return (
    <div className="flex justify-center gap-2">
      {digits.map((char, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          autoFocus={i === 0}
          disabled={disabled}
          value={char.trim()}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={handlePaste}
          className="size-11 rounded-md border border-input bg-background text-center text-lg font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      ))}
    </div>
  )
}

// Dukungan WebAuthn cuma bisa dicek di browser — di server dianggap tidak
// didukung (tombol tidak dirender), lalu muncul begitu hidrasi selesai.
const noopSubscribe = () => () => {}
function usePasskeySupported() {
  return useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => false)
}

// Tombol "Masuk dengan Passkey" — tanpa username/password: perangkat yang
// menawarkan akun tersimpan, pegawai cukup sidik jari/Face ID/PIN layar.
// Tidak lewat captcha Turnstile: tiap percobaan butuh tanda tangan kunci
// privat dari perangkat, dan blokir IP tetap berlaku di server.
function PasskeyLoginButton({ disabled }: { disabled?: boolean }) {
  const supported = usePasskeySupported()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  if (!supported) return null

  function handleClick() {
    setError(null)
    startTransition(async () => {
      const start = await startPasskeyLoginAction()
      if ("error" in start) {
        setError(start.error)
        return
      }
      let response
      try {
        response = await startAuthentication({ optionsJSON: start.options })
      } catch (e) {
        // NotAllowedError = dibatalkan pengguna / waktu habis / tidak ada
        // passkey yang dipilih — bukan kesalahan sistem.
        setError(
          e instanceof Error && e.name === "NotAllowedError"
            ? "Login dengan passkey dibatalkan."
            : "Passkey tidak dapat digunakan di perangkat ini. Silakan masuk dengan password."
        )
        return
      }
      const result = await passkeyLoginAction(start.challengeId, response)
      if (result?.error) setError(result.error)
    })
  }

  return (
    <div className="mt-4 grid gap-4">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        atau
        <span className="h-px flex-1 bg-border" />
      </div>
      <Button type="button" variant="outline" className="w-full" disabled={disabled || isPending} onClick={handleClick}>
        <Fingerprint className="size-4" />
        {isPending ? "Menunggu passkey..." : "Masuk dengan Passkey"}
      </Button>
      {error ? <p className="text-destructive text-sm">{error}</p> : null}
    </div>
  )
}

export function LoginForm({ passkeyEnabled = false }: { passkeyEnabled?: boolean }) {
  const [state, formAction, isPending] = useActionState(loginAction, undefined)
  // Controlled — username/password HARUS tetap terisi & ikut terkirim saat
  // modal kode 2FA submit, tanpa user mengetik ulang.
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [twoFactorOpen, setTwoFactorOpen] = useState(false)
  const [attempts, setAttempts] = useState(0)
  const [totp, setTotp] = useState("")
  const [useRecoveryCode, setUseRecoveryCode] = useState(false)
  const [recoveryCode, setRecoveryCode] = useState("")
  const [humanVerified, setHumanVerified] = useState(false)
  const otpFormRef = useRef<HTMLFormElement>(null)
  const wasPending = useRef(false)

  const step1Error =
    !twoFactorOpen && state && "error" in state ? state.error : undefined
  const modalError = twoFactorOpen && state && "error" in state ? state.error : undefined

  function resetToLogin() {
    setTwoFactorOpen(false)
    setUsername("")
    setPassword("")
    setAttempts(0)
    setTotp("")
    setRecoveryCode("")
    setUseRecoveryCode(false)
  }

  useEffect(() => {
    // Hanya bereaksi SEKALI per transisi pending -> selesai (bukan tiap kali
    // objek state berubah referensi) — mencegah double-count di React
    // Strict Mode / re-render lain yang tidak terkait submit baru.
    if (!wasPending.current || isPending) {
      wasPending.current = isPending
      return
    }
    wasPending.current = isPending

    if (state && "requiresTwoFactor" in state) {
      setTwoFactorOpen(true)
      return
    }
    if (twoFactorOpen && state && "error" in state) {
      const nextAttempts = attempts + 1
      if (nextAttempts >= MAX_MODAL_ATTEMPTS) {
        resetToLogin()
        return
      }
      setAttempts(nextAttempts)
      setTotp("")
      setRecoveryCode("")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPending])

  return (
    <div className="w-full">
      <div className="mb-6">
        {/* Logo TIDAK ditaruh di sini lagi (dulu cuma tampil di mobile,
            lg:hidden) — di mobile pun sudah ada logo di banner foto atas
            (app/login/page.tsx), jadi dobel & bikin tampilan tidak rapi.
            SENGAJA plain <div>/<h1>/<p> di sini, BUKAN komponen Card —
            Card bawa kelas rounded-xl/overflow-hidden/bg-card yang
            (walau shadow & ring-nya di-nol-kan) tetap kelihatan seperti
            "kotak kartu" tersisa di sekitar form. */}
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Masuk</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Gunakan username dan password akun Anda untuk melanjutkan.
        </p>
      </div>
      <div>
        <form action={formAction} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              name="username"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={twoFactorOpen}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={twoFactorOpen}
            />
          </div>
          <TurnstileWidget onVerifiedChange={setHumanVerified} />
          {step1Error ? <p className="text-destructive text-sm">{step1Error}</p> : null}
          <Button type="submit" className="w-full" disabled={isPending || twoFactorOpen || !humanVerified}>
            {isPending && !twoFactorOpen ? "Memproses..." : humanVerified ? "Masuk" : "Menunggu verifikasi…"}
          </Button>
        </form>
        {passkeyEnabled ? <PasskeyLoginButton disabled={isPending || twoFactorOpen} /> : null}
      </div>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" />

      <Dialog open={twoFactorOpen} onOpenChange={(open) => !open && resetToLogin()}>
        <DialogContent className="max-w-sm text-center">
          <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-blue-950/10 text-blue-950 dark:bg-blue-400/10 dark:text-blue-300">
            <KeyRound className="size-7" />
          </div>
          <div className="grid gap-1">
            <h2 className="text-lg font-semibold">Masukkan Kode OTP</h2>
            <p className="text-sm text-muted-foreground">
              {useRecoveryCode
                ? "Masukkan salah satu kode pemulihan yang Anda simpan saat aktivasi 2FA (khusus akun Super Admin)."
                : "Buka aplikasi authenticator Anda dan masukkan 6 digit kode yang tampil."}
            </p>
          </div>

          <form ref={otpFormRef} action={formAction} className="grid gap-4">
            {/* Hidden — username/password sudah divalidasi di step 1, ikut
                terkirim lagi di sini karena authorize() perlu keduanya lagi
                untuk mem-verifikasi ulang password + kode 2FA sekaligus. */}
            <input type="hidden" name="username" value={username} />
            <input type="hidden" name="password" value={password} />

            {useRecoveryCode ? (
              <Input
                name="recoveryCode"
                placeholder="XXXX-XXXX"
                autoFocus
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
              />
            ) : (
              <>
                <OtpBoxes
                  value={totp}
                  onChange={setTotp}
                  disabled={isPending}
                  // Digit ke-6 terisi → langsung verifikasi tanpa klik tombol.
                  onComplete={() => setTimeout(() => otpFormRef.current?.requestSubmit(), 0)}
                />
                <input type="hidden" name="totp" value={totp} />
              </>
            )}

            <button
              type="button"
              className="text-xs text-muted-foreground underline-offset-2 hover:underline"
              onClick={() => {
                setUseRecoveryCode((prev) => !prev)
                setTotp("")
                setRecoveryCode("")
              }}
            >
              {useRecoveryCode ? "Pakai kode authenticator" : "Tidak bisa akses authenticator?"}
            </button>
            {useRecoveryCode ? (
              <p className="-mt-2 text-xs text-muted-foreground">
                Tidak punya kode pemulihan atau HP hilang? Hubungi Super Admin untuk me-reset 2FA
                akun Anda.
              </p>
            ) : null}

            {modalError ? <p className="text-destructive text-sm">{modalError}</p> : null}

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending ? "Memverifikasi..." : "Verifikasi Kode"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
