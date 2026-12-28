import { TwoFactorOptionalSetupPage } from "@/components/two-factor-setup-page"

export default function AdminTwoFactorSetupPage() {
  return (
    <TwoFactorOptionalSetupPage dashboardHref="/admin/dashboard" settingsHref="/admin/pengaturan" />
  )
}
