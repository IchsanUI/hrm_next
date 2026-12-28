import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { Breadcrumb } from "@/components/breadcrumb"
import { TwoFactorSetupWizard } from "@/components/two-factor-setup-wizard"

// Halaman aktivasi 2FA OPSIONAL untuk pegawai/HR (dipakai di
// /pegawai/pengaturan/2fa & /admin/pengaturan/2fa). Super Admin tetap memakai
// route wajib /admin/keamanan/2fa/setup yang dipaksa proxy.ts.
export async function TwoFactorOptionalSetupPage({
  dashboardHref,
  settingsHref,
}: {
  dashboardHref: string
  settingsHref: string
}) {
  const session = await auth()
  if (!session?.user) redirect("/login")
  if (session.user.role === "SUPER_ADMIN") redirect("/admin/keamanan/2fa/setup")

  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { totpEnabledAt: true },
  })
  if (user?.totpEnabledAt) redirect(settingsHref)

  return (
    <div className="mx-auto grid max-w-lg gap-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Dashboard", href: dashboardHref },
            { label: "Pengaturan Akun", href: settingsHref },
            { label: "Aktivasi 2FA" },
          ]}
        />
        <h1 className="mb-1 text-2xl font-semibold">Aktifkan Autentikasi Dua Faktor</h1>
        <p className="text-sm text-muted-foreground">
          Pasang aplikasi authenticator di HP Anda (Google Authenticator, Microsoft Authenticator,
          Authy, dll), lalu ikuti langkah di bawah. Setelah aktif, kode 6 digit diminta setiap kali
          login.
        </p>
      </div>
      <TwoFactorSetupWizard username={session.user.username} doneHref={settingsHref} />
    </div>
  )
}
