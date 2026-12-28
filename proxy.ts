import NextAuth from "next-auth"
import authConfig from "@/auth.config"
import { menuKeyForPath } from "@/lib/hr-menu-access"
import { featureForPath, lockedPageHref } from "@/lib/feature-registry"
import { getFeatureLocks } from "@/lib/feature-flags"

const { auth } = NextAuth(authConfig)

export default auth(async (req) => {
  const { nextUrl } = req
  const isLoggedIn = !!req.auth
  const role = req.auth?.user?.role
  const employeeId = req.auth?.user?.employeeId

  const isLoginPage = nextUrl.pathname === "/login"
  const isAdminRoute = nextUrl.pathname.startsWith("/admin")
  const isEmployeeRoute = nextUrl.pathname.startsWith("/pegawai")
  const isTwoFactorSetupPage = nextUrl.pathname === "/admin/keamanan/2fa/setup"
  const isPasswordChangePage = nextUrl.pathname === "/ganti-password"
  const isApiRoute = nextUrl.pathname.startsWith("/api/")

  // /api/** (kecuali /api/auth) ikut melewati proxy HANYA untuk satu hal:
  // pengguna yang wajib ganti password tidak boleh memakai API/unduhan
  // (mis. PDF/Excel) dengan sesinya. Selebihnya route API menangani
  // autentikasinya sendiri — tidak ada redirect di sini.
  if (isApiRoute) {
    if (req.auth?.user?.passwordAction) {
      return Response.json({ error: "Password Anda wajib diganti terlebih dahulu." }, { status: 403 })
    }
    return
  }

  if (!isLoggedIn) {
    if (isAdminRoute || isEmployeeRoute || isPasswordChangePage) {
      return Response.redirect(new URL("/login", nextUrl))
    }
    return
  }

  const isAdminRole = role === "SUPER_ADMIN" || role === "HR_ADMIN"
  const homeForRole = isAdminRole ? "/admin/dashboard" : "/pegawai/dashboard"

  if (isLoginPage) {
    return Response.redirect(new URL(homeForRole, nextUrl))
  }
  // SUPER_ADMIN yang belum menyelesaikan setup 2FA dipaksa ke wizard di
  // route /admin/** & /pegawai/** manapun (kecuali wizard-nya sendiri) —
  // login dengan password SUDAH berhasil (sesi terbentuk), tapi akses ke
  // fitur lain diblokir sampai enrollment selesai.
  // SENGAJA dibatasi ke isAdminRoute/isEmployeeRoute (BUKAN semua path
  // termasuk "/") — signIn({redirectTo:"/"}) di loginAction menyerahkan
  // redirect awal ke app/page.tsx (pakai redirect() ala Next.js, ikut alur
  // resolusi Server Action). Kalau middleware ikut me-redirect path "/"
  // secara mentah di tengah alur itu juga, response Server Action-nya rusak
  // ("An unexpected response was received from the server" di client) —
  // insiden nyata pernah kejadian. Membiarkan "/" apa adanya di sini, lalu
  // menjaganya di /admin & /pegawai (tujuan akhir redirect app/page.tsx),
  // menghindari itu karena permintaan berikutnya sudah navigasi biasa,
  // bukan bagian dari respons Server Action.
  const needsTwoFactorSetup = role === "SUPER_ADMIN" && req.auth?.user?.twoFactorEnabled === false
  if (needsTwoFactorSetup && (isAdminRoute || isEmployeeRoute || isPasswordChangePage) && !isTwoFactorSetupPage) {
    return Response.redirect(new URL("/admin/keamanan/2fa/setup", nextUrl))
  }
  // Password awal/hasil reset admin (MUST_CHANGE) atau kedaluwarsa (EXPIRED)
  // — semua halaman aplikasi diblokir kecuali /ganti-password (logout ada di
  // halaman itu). Dicek SETELAH 2FA: TOTP tetap faktor terpisah. Lihat
  // lib/password-policy.ts & docs/prd-masa-berlaku-password.md.
  const passwordAction = req.auth?.user?.passwordAction
  if (passwordAction && (isAdminRoute || isEmployeeRoute) && !isTwoFactorSetupPage) {
    return Response.redirect(new URL("/ganti-password", nextUrl))
  }
  if (!passwordAction && isPasswordChangePage) {
    return Response.redirect(new URL(homeForRole, nextUrl))
  }
  if (isAdminRoute && !isAdminRole) {
    return Response.redirect(new URL(homeForRole, nextUrl))
  }
  // HR_ADMIN (bukan SUPER_ADMIN) cuma boleh masuk grup menu yang sudah
  // dibuka lewat Manajemen Akses HR (lihat lib/hr-menu-access.ts). Menu di
  // luar peta itu (Dashboard, Profil Saya, Ajukan Izin, Riwayat Izin,
  // Approval Center, Peraturan, dan menu khusus SUPER_ADMIN yang memang
  // sengaja dijaga lewat cek role di atas, bukan lewat peta ini) tidak
  // pernah diblokir di sini.
  if (isAdminRoute && role === "HR_ADMIN") {
    const requiredKey = menuKeyForPath(nextUrl.pathname)
    const menuAccess = req.auth?.user?.menuAccess ?? []
    if (requiredKey && !menuAccess.includes(requiredKey)) {
      return Response.redirect(new URL(homeForRole, nextUrl))
    }
  }
  // /pegawai/** = fitur self-service pegawai (profil, ajukan izin, dst).
  // Aksesnya berdasarkan "punya data pegawai" (employeeId), bukan role —
  // supaya HR_ADMIN (yang tetap pegawai sungguhan) tidak kehilangan menu
  // self-service miliknya sendiri setelah diberi akses admin.
  if (isEmployeeRoute && !employeeId) {
    return Response.redirect(new URL(homeForRole, nextUrl))
  }
  // Fitur yang dinonaktifkan sementara oleh SuperAdmin (lib/feature-registry.ts,
  // docs/prd-penonaktifan-fitur.md): halaman dialihkan ke keterangan, kiriman
  // formulir/server action ditolak. SuperAdmin selalu lolos untuk menguji;
  // HR Admin ikut terkunci seperti pegawai lain. Tab Notifikasi tetap bisa
  // dibuka walau Pengumuman nonaktif (notifikasi tinggal di halaman yang sama).
  if (isEmployeeRoute && role !== "SUPER_ADMIN") {
    const feature = featureForPath(nextUrl.pathname)
    if (feature) {
      const locks = await getFeatureLocks()
      const notificationTab =
        feature.key === "pengumuman" &&
        nextUrl.pathname === "/pegawai/pengumuman" &&
        nextUrl.searchParams.get("tab") === "notifikasi"
      if (locks[feature.key] && !notificationTab) {
        if (req.method !== "GET" && req.method !== "HEAD") {
          return Response.json({ error: "Fitur ini sedang dinonaktifkan sementara." }, { status: 403 })
        }
        return Response.redirect(new URL(lockedPageHref(feature.key), nextUrl))
      }
    }
  }
})

export const config = {
  // `api/auth` dikecualikan (endpoint NextAuth sendiri); /api lain masuk
  // hanya untuk blokir password wajib-ganti (lihat isApiRoute di atas).
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
}
