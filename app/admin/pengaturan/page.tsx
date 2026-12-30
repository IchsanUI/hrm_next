import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { Breadcrumb } from "@/components/breadcrumb"
import { AccountSettingsForm } from "@/components/account-settings-form"
import { TwoFactorSettingsCard } from "@/components/two-factor-settings-card"
import { PasskeySettingsCard } from "@/components/passkey-settings-card"
import { getPasskeyRows, isPasskeyEnabled } from "@/lib/auth/passkey"
import { PushNotificationToggle } from "@/components/push-notification-toggle"
import { PwaInstallGuide } from "@/components/pwa-install-guide"

export default async function AdminPengaturanPage() {
  const session = await auth()
  const [user, pushSubscriptionCount] = session?.user.id
    ? await Promise.all([
        prisma.user.findUnique({ where: { id: Number(session.user.id) }, select: { avatarUrl: true, totpEnabledAt: true } }),
        prisma.pushSubscription.count({ where: { userId: Number(session.user.id) } }),
      ])
    : [null, 0]
  const [passkeys, passkeyEnabled] = await Promise.all([
    session?.user.id ? getPasskeyRows(Number(session.user.id)) : Promise.resolve([]),
    isPasskeyEnabled(),
  ])

  return (
    <div className="grid gap-6">
      <div>
        <Breadcrumb
          items={[
            { label: "Dashboard", href: "/admin/dashboard" },
            { label: "Pengaturan Akun" },
          ]}
        />
        <h1 className="mb-1 text-2xl font-semibold">Pengaturan Akun</h1>
        <p className="text-sm text-muted-foreground">
          Atur foto profil, username, dan password akun Anda.
        </p>
      </div>
      <AccountSettingsForm
        currentUsername={session?.user.username ?? ""}
        currentAvatarUrl={user?.avatarUrl ?? null}
        extraCards={[
          <TwoFactorSettingsCard
            key="2fa"
            enabled={!!user?.totpEnabledAt}
            isSuperAdmin={session?.user.role === "SUPER_ADMIN"}
            setupHref={
              session?.user.role === "SUPER_ADMIN" ? "/admin/keamanan/2fa/setup" : "/admin/pengaturan/2fa"
            }
          />,
          <PasskeySettingsCard key="passkey" passkeys={passkeys} featureEnabled={passkeyEnabled} />,
          <PushNotificationToggle key="push" initiallySubscribed={pushSubscriptionCount > 0} />,
        ]}
      />
      <PwaInstallGuide />
    </div>
  )
}
