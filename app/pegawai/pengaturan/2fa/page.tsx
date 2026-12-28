import { TwoFactorOptionalSetupPage } from "@/components/two-factor-setup-page"

export default function PegawaiTwoFactorSetupPage() {
  return (
    <TwoFactorOptionalSetupPage
      dashboardHref="/pegawai/dashboard"
      settingsHref="/pegawai/pengaturan"
    />
  )
}
