# PRD — Single Sign-On (SSO) dengan Akun HRIS

| | |
|---|---|
| **Modul** | Identitas & Akses — Single Sign-On |
| **Status dokumen** | Draf 2 — keputusan awal 22 Desember 2026 (bagian 13) |
| **Tanggal** | 22 Desember 2026 |
| **Penyusun** | EDP/IT Perumda BPR Bank Gresik |
| **Pemangku kepentingan** | Direksi, EDP/IT, SDM/Personalia, pemilik aplikasi internal lain, Kepatuhan/Manajemen Risiko, seluruh pegawai |

Dokumen ini menjelaskan rencana menjadikan akun HRIS sebagai **satu akun untuk
semua aplikasi internal**. Pegawai cukup mengingat satu username dan password,
dan IT cukup mengelola akun di satu tempat. Keputusan yang sudah diambil dan poin yang masih
menunggu dikumpulkan di **bagian 13**.

---

## 1. Latar Belakang

Saat ini setiap aplikasi internal memiliki daftar pengguna dan password sendiri.
Akibatnya:

1. Pegawai harus mengingat banyak password, sehingga cenderung memakai password
   yang sama atau mencatatnya di tempat yang tidak aman.
2. Saat pegawai **resign atau mutasi**, akunnya harus dinonaktifkan satu per satu
   di setiap aplikasi. Akun yang terlewat tetap bisa dipakai.
3. Aturan keamanan (panjang password, masa berlaku, penguncian, 2FA) berbeda di
   tiap aplikasi dan sulit diaudit.
4. Jejak siapa masuk ke aplikasi mana tersebar di banyak tempat.

HRIS sudah menjadi sumber data pegawai yang resmi dan sudah memiliki kontrol
login yang memadai:

| Kontrol | Kondisi di HRIS saat ini |
|---|---|
| Penyimpanan password | Hash bcrypt, riwayat password (menolak N password terakhir) |
| Penguncian akun | Terkunci setelah **5 kali** gagal (password atau kode 2FA) |
| 2FA (TOTP) | **Wajib** untuk Super Admin, lengkap dengan kode pemulihan |
| Kebijakan password | Masa berlaku dan pengingat sesuai Kebijakan Keamanan (PADK OJK 43/2025) |
| Logout otomatis | Setelah tidak aktif (bawaan **15 menit**, dapat diatur) |
| Perlindungan bot | Cloudflare Turnstile di halaman login, blokir IP |
| Audit | Log Aktivitas, Aktivitas Login pegawai, deteksi anomali di Dashboard Sistem |
| Siklus hidup akun | Akun nonaktif otomatis saat pegawai dinonaktifkan |

Karena itu HRIS paling tepat dijadikan **penyedia identitas (Identity
Provider)** bagi aplikasi lain.

## 2. Tujuan

1. Pegawai masuk ke semua aplikasi internal yang terhubung dengan **username dan
   password HRIS yang sama**.
2. Sekali login di satu aplikasi, aplikasi lain dapat dibuka **tanpa login ulang**
   selama sesi masih aktif.
3. Akun yang dinonaktifkan, dikunci, atau direset passwordnya di HRIS **langsung
   berlaku** di semua aplikasi terhubung.
4. Satu kebijakan keamanan (password, penguncian, 2FA, logout otomatis) untuk
   semua aplikasi.
5. Satu jejak audit: siapa masuk ke aplikasi apa, kapan, dari mana.

**Di luar cakupan versi ini:**

- Aplikasi milik vendor yang tidak mendukung standar SSO dan tidak dapat diberi
  lapisan perantara (lihat bagian 8.3). Contohnya *core banking* bila vendor tidak
  menyediakan integrasi.
- Login ke Windows/komputer kantor (domain Active Directory).
- Akses untuk pihak luar (nasabah, vendor).
- Hak akses **di dalam** aplikasi lain (menu apa yang boleh dibuka). Hak akses
  tetap diatur oleh masing-masing aplikasi. HRIS hanya memastikan **siapa**
  penggunanya, ditambah data dasar untuk membantu (bagian 6).

## 3. Istilah

| Istilah | Arti |
|---|---|
| **SSO** | Single Sign-On: satu kali login untuk banyak aplikasi |
| **Identity Provider (IdP)** | Sistem yang memeriksa identitas pengguna. Di sini: HRIS |
| **Aplikasi terhubung** (client) | Aplikasi lain yang memakai login HRIS |
| **OpenID Connect (OIDC)** | Standar terbuka untuk SSO di atas OAuth 2.0, didukung hampir semua bahasa pemrograman dan framework |
| **Token** | Bukti login bertanda tangan digital yang diberikan HRIS ke aplikasi terhubung |

## 4. Pengguna dan Peran

| Peran | Kebutuhan |
|---|---|
| **Pegawai** | Login sekali, membuka aplikasi lain tanpa login ulang, melihat aplikasi mana saja yang pernah memakai akunnya. |
| **Super Admin / EDP-IT** | Mendaftarkan aplikasi terhubung, mengatur siapa yang boleh masuk ke tiap aplikasi, mencabut akses, memantau login per aplikasi. |
| **HR Admin** | Tidak ada tugas baru. Menonaktifkan pegawai di HRIS otomatis memutus akses ke semua aplikasi. |
| **Pemilik/pengembang aplikasi lain** | Menghubungkan aplikasinya ke HRIS mengikuti panduan integrasi (bagian 9). |
| **Kepatuhan / Audit** | Menelusuri akses pengguna ke seluruh aplikasi dari satu tempat. |

## 5. Pengalaman Pengguna

### 5.1 Login pertama kali

1. Pegawai membuka aplikasi lain, misalnya `segel.bankgresik.co.id`.
2. Aplikasi menampilkan tombol **Masuk dengan Akun HRIS**, atau langsung
   mengalihkan ke HRIS.
3. Halaman login HRIS tampil seperti biasa, ditambah keterangan
   **"Masuk untuk melanjutkan ke {Nama Aplikasi}"** beserta logonya.
4. Pegawai memasukkan username dan password HRIS, lalu **kode 2FA** (wajib untuk SSO).
5. Pegawai kembali ke aplikasi tadi dalam keadaan sudah login.

### 5.2 Membuka aplikasi lain

Selama sesi HRIS masih aktif, membuka aplikasi terhubung lain langsung masuk
tanpa mengetik password lagi.

### 5.3 Logout

- **Keluar** di sebuah aplikasi hanya mengakhiri sesi di aplikasi itu.
- **Keluar dari semua aplikasi** (tombol di HRIS) mengakhiri sesi HRIS dan
  memberi tahu semua aplikasi terhubung agar mengakhiri sesinya (*back-channel
  logout*, bagian 7.4).
- Logout otomatis karena tidak aktif di HRIS juga mengakhiri sesi SSO.

### 5.4 Kondisi khusus

| Kondisi | Yang terjadi |
|---|---|
| Password wajib diganti (awal/reset/kedaluwarsa) | Pegawai diarahkan ke halaman ganti password HRIS dulu, baru kembali ke aplikasi |
| Akun terkunci / nonaktif | Login ditolak dengan pesan yang sama seperti di HRIS |
| Pegawai tidak diberi akses ke aplikasi itu | Halaman HRIS: "Akun Anda tidak memiliki akses ke {Nama Aplikasi}. Hubungi EDP/IT." |
| Pegawai belum mengaktifkan 2FA | Diarahkan ke halaman aktivasi 2FA HRIS dulu (SSO mewajibkan 2FA, bagian 13), lalu kembali ke aplikasi |

### 5.5 Di HRIS (pegawai)

- Menu **Aktivitas Login** menampilkan juga login ke aplikasi terhubung: nama
  aplikasi, waktu, perangkat, dan IP.
- Bagian baru **Aplikasi Terhubung**: daftar aplikasi yang pernah dipakai,
  dengan tombol **Keluar dari aplikasi ini**.

## 6. Data yang Dibagikan ke Aplikasi Terhubung

Prinsip: **seminimal mungkin**, dan hanya data yang diminta aplikasi serta
diizinkan saat pendaftaran.

| Data (claim) | Contoh | Keterangan |
|---|---|---|
| `sub` | `u_8f3a…` | ID pengguna tetap dan acak, **bukan** NIP atau ID database. Tidak berubah walau username diganti |
| `preferred_username` | `ichsan` | Username HRIS |
| `name` | Mochammad Ichsan | Nama lengkap |
| `email` | … | Bila diizinkan |
| `nip` | 2312030084 | Bila diizinkan |
| `department`, `position` | Personalia, Umum & IT / EDP/IT | Bila diizinkan, untuk membantu aplikasi mengatur hak akses |
| `hris_role` | EMPLOYEE / HR_ADMIN / SUPER_ADMIN | Bila diizinkan |
| `groups` | `["sso:segel-admin"]` | Grup akses aplikasi yang diatur di HRIS (opsional, bagian 7.3) |
| `amr` | `["pwd","otp"]` | Cara login (password saja atau dengan 2FA) |

Data sensitif seperti NIK, alamat, rekening, gaji, dan dokumen **tidak pernah**
dibagikan lewat SSO.

## 7. Kebutuhan Fungsional

### 7.1 HRIS sebagai penyedia identitas (OIDC Provider)

- Mendukung **OpenID Connect** dengan alur *Authorization Code + PKCE*. Ini alur
  yang direkomendasikan untuk aplikasi web maupun mobile.
- Endpoint standar: *discovery* (`/.well-known/openid-configuration`),
  *authorize*, *token*, *userinfo*, *JWKS* (kunci publik), *end session*, dan
  *revocation*.
- Token ditandatangani dengan kunci asimetris (RS256 atau ES256). Kunci dapat
  **dirotasi** tanpa memutus aplikasi (kunci lama tetap diterbitkan di JWKS
  selama masa transisi).
- Masa berlaku token pendek: *ID/access token* **10 menit**, *refresh token*
  mengikuti sesi dan langsung tidak berlaku bila akun dinonaktifkan, dikunci,
  passwordnya diganti/direset, atau semua sesinya dicabut.
- Seluruh kontrol login HRIS tetap berlaku: Turnstile, penguncian 5 kali gagal,
  blokir IP, kebijakan password, 2FA, dan logout otomatis.

### 7.2 Pendaftaran aplikasi (menu baru: Monitoring System → Aplikasi SSO)

Hanya Super Admin. Untuk setiap aplikasi:

| Isian | Keterangan |
|---|---|
| Nama & logo | Ditampilkan di halaman login HRIS |
| *Redirect URI* | Alamat kembali setelah login. **Harus cocok persis**, wajib HTTPS (kecuali `localhost` untuk pengembangan) |
| *Post-logout redirect URI* | Alamat setelah logout |
| *Back-channel logout URI* | Opsional, untuk logout serentak |
| Jenis aplikasi | Web dengan server (*confidential*, memakai client secret) atau aplikasi tanpa server/mobile (*public*, hanya PKCE) |
| Data yang boleh diminta | Pilih dari daftar di bagian 6 |
| Wajib 2FA | Selalu aktif untuk semua aplikasi (keputusan 22 Desember 2026); tidak dapat dimatikan per aplikasi |
| Status | Aktif / Nonaktif (menonaktifkan memutus semua sesi aplikasi itu) |

- **Client secret** ditampilkan **sekali** saat dibuat, disimpan dalam bentuk
  hash, dan dapat dirotasi.
- Setiap perubahan tercatat di Log Aktivitas.

### 7.3 Siapa yang boleh masuk ke aplikasi

Per aplikasi, Super Admin memilih salah satu:

1. **Semua pegawai aktif**;
2. **Bagian tertentu** dan/atau **peran tertentu**; atau
3. **Daftar pengguna tertentu**.

Opsional: **grup akses** per aplikasi (mis. `segel-admin`, `segel-pengguna`)
yang dikirim lewat claim `groups`. Aplikasi dapat memakainya untuk menentukan
hak akses di dalamnya.

### 7.4 Sesi dan logout

- Sesi SSO berbagi aturan dengan sesi HRIS: logout otomatis setelah tidak aktif
  dan batas sesi maksimum.
- **Back-channel logout**: saat pengguna keluar dari semua aplikasi, akunnya
  dinonaktifkan, atau sesinya dicabut Super Admin, HRIS mengirim pemberitahuan
  ke setiap aplikasi yang mendaftarkan *back-channel logout URI*.
- Aplikasi yang tidak mendukung back-channel logout tetap aman karena *access
  token* hanya berlaku 10 menit dan *refresh token* langsung dicabut.

### 7.5 Audit dan pemantauan

- Log Aktivitas mencatat: login SSO berhasil/gagal per aplikasi, persetujuan
  token, logout, pencabutan, perubahan pendaftaran aplikasi, dan rotasi secret
  atau kunci.
- Dashboard Sistem menambah kartu **Login per aplikasi**. Deteksi anomali yang
  sudah ada (login gagal beruntun, IP baru, di luar jam kerja, dsb.) juga
  mencakup login SSO.

### 7.6 Akun darurat (break-glass)

Setiap aplikasi terhubung **wajib** menyimpan **satu akun admin lokal** yang
tidak memakai SSO. Akun ini disimpan aman dan hanya dipakai bila HRIS tidak
dapat diakses. Pemakaiannya dicatat dan dilaporkan.

## 8. Pilihan Arsitektur

### 8.1 Opsi

| | **A. OIDC Provider di dalam HRIS** | **B. Server identitas terpisah (mis. Keycloak) memakai akun HRIS** |
|---|---|---|
| Cara kerja | HRIS menambahkan endpoint OIDC memakai pustaka bersertifikat OpenID (mis. `oidc-provider` untuk Node.js) | Keycloak dipasang sebagai container terpisah; pengguna & password tetap dari database HRIS lewat *user federation* |
| Halaman login | Halaman login HRIS yang sudah ada (Turnstile, 2FA, ganti password) | Halaman login Keycloak (perlu disesuaikan tampilannya) |
| Kebijakan keamanan | Satu tempat, memakai yang sudah ada | Harus disinkronkan antara HRIS dan Keycloak (password policy, 2FA, penguncian) |
| Infrastruktur | Tidak ada server baru | Tambah container, database, dan pemeliharaan Keycloak |
| Fitur lanjutan (SAML, LDAP, social login) | Tidak ada, kecuali dibangun | Tersedia bawaan |
| Risiko | HRIS menjadi komponen kritis | HRIS **dan** Keycloak menjadi komponen kritis |

### 8.2 Rekomendasi

**Opsi A**: HRIS sebagai OIDC Provider, memakai **pustaka OIDC bersertifikat**.
Protokolnya tidak ditulis dari nol. Alasannya:

- semua kontrol login yang sudah diuji di HRIS (2FA, penguncian, kebijakan
  password, Turnstile, logout otomatis, audit) langsung berlaku tanpa
  sinkronisasi;
- tidak ada server baru yang harus dirawat tim IT yang kecil;
- kebutuhan saat ini cukup dipenuhi OIDC.

Opsi B dipertimbangkan kembali bila kelak dibutuhkan SAML atau LDAP untuk banyak
aplikasi vendor.

### 8.3 Aplikasi yang tidak mendukung OIDC

Untuk aplikasi internal lama yang tidak bisa diubah, dipasang **perantara
autentikasi** (*reverse proxy* seperti `oauth2-proxy`) di depan aplikasi.
Pengguna harus login HRIS sebelum halaman aplikasi bisa dibuka. Aplikasi menerima
identitas pengguna lewat header dari proxy.

**Tidak direkomendasikan:** menyalin atau menyinkronkan password HRIS ke database
aplikasi lain. Cara ini memperbanyak tempat penyimpanan password dan melemahkan
keamanan.

### 8.4 Catatan teknis

- Endpoint OIDC dibuat sebagai **route API biasa**, bukan Server Action, supaya
  aman dari aturan WAF Cloudflare (pengalaman upload Perpustakaan).
- Kunci penandatangan token disimpan terenkripsi (pola sama dengan rahasia TOTP)
  dan **ikut backup**.
- Tabel baru (usulan): `OidcClient`, `OidcClientAccess`, `OidcGrant`/`OidcSession`,
  `OidcSigningKey`, dan penyimpanan *authorization code* & *refresh token*
  (disimpan sebagai hash).
- Alamat penerbit (*issuer*) tetap, misalnya `https://{domain HRIS}`. Mengganti
  domain HRIS kelak berarti semua aplikasi harus dikonfigurasi ulang.

## 9. Panduan Integrasi untuk Aplikasi Lain (ringkas)

1. Minta EDP/IT mendaftarkan aplikasi dan menerima `client_id`, `client_secret`
   (untuk aplikasi dengan server), dan alamat *discovery*.
2. Pakai pustaka OIDC standar sesuai bahasa/framework (mis. Laravel Socialite,
   NextAuth/Auth.js, Spring Security, `openid-client`, .NET OpenIdConnect).
3. Alur: *Authorization Code + PKCE*, scope `openid profile` plus data lain yang
   diizinkan.
4. Petakan pengguna berdasarkan `sub`, **bukan** username atau nama.
5. Sediakan akun admin lokal darurat (bagian 7.6).
6. Uji di lingkungan pengembangan HRIS sebelum produksi.

EDP/IT menyiapkan dokumen integrasi lengkap beserta contoh kode saat Tahap 1
selesai.

## 10. Kebutuhan Nonfungsional

| Aspek | Kebutuhan |
|---|---|
| Ketersediaan | HRIS menjadi pintu masuk semua aplikasi. Target ketersediaan jam kerja ≥ 99,5%, pemantauan uptime, dan prosedur pemulihan yang teruji |
| Dampak HRIS mati | Pengguna yang sudah login tetap bekerja sampai token habis. Login baru gagal, dan akun darurat dipakai bila perlu |
| Keamanan | HTTPS wajib, redirect URI cocok persis, PKCE wajib, `state` dan `nonce` diperiksa, secret & token disimpan sebagai hash, rotasi kunci berkala |
| Kinerja | Proses login SSO ≤ 2 detik di luar waktu pengguna mengetik |
| Privasi | Data minimal per aplikasi (bagian 6); pengguna dapat melihat aplikasi yang memakai akunnya |
| Regulasi | Selaras dengan ketentuan manajemen risiko TI dan pengamanan logic (PADK OJK 43/2025) yang sudah diacu Kebijakan Keamanan HRIS; dikonfirmasi Kepatuhan |

## 11. Tahapan Rilis

| Tahap | Isi |
|---|---|
| **0 — Prasyarat** | **2FA tersedia untuk semua pengguna HRIS** (bagian 15), karena SSO mewajibkan 2FA |
| **1 — Fondasi & pilot** | OIDC Provider di HRIS, menu Aplikasi SSO, aturan akses "semua pegawai / bagian / peran", audit, dan **satu aplikasi pilot** (usulan: Layanan Segel Dokumen) |
| **2 — Perluasan** | Back-channel logout, grup akses, kartu Dashboard Sistem, bagian Aplikasi Terhubung di Aktivitas Login, dan aplikasi internal berikutnya |
| **3 — Opsional** | Perantara `oauth2-proxy` hanya bila ada aplikasi lama yang sulit diubah. Semua aplikasi yang dihubungkan dibangun sendiri oleh IT, jadi diharapkan langsung memakai OIDC |

## 12. Metrik Keberhasilan

- Jumlah aplikasi internal yang sudah memakai login HRIS.
- Jumlah akun lokal di aplikasi lain yang dapat dihapus (kecuali akun darurat).
- Waktu pemutusan akses pegawai resign di semua aplikasi: **< 1 menit** setelah
  dinonaktifkan di HRIS.
- Penurunan laporan "lupa password" di aplikasi lain.
- Tidak ada temuan audit terkait akun aktif milik pegawai yang sudah keluar.

## 13. Pertanyaan untuk Review

| No. | Keputusan yang dibutuhkan | Usulan awal |
|---|---|---|
| 1 | Aplikasi apa saja yang akan dihubungkan, dan teknologinya apa? | Inventarisasi oleh EDP/IT. Pilot: Layanan Segel Dokumen |
| 2 | Arsitektur: OIDC di dalam HRIS atau Keycloak terpisah? | Opsi A, OIDC di dalam HRIS (bagian 8.2) |
| 3 | Siapa yang boleh masuk ke aplikasi baru secara bawaan? | Tidak ada; Super Admin memilih per aplikasi |
| 4 | Apakah 2FA diwajibkan untuk semua pegawai saat memakai SSO? | Tidak semua. Wajib untuk Super Admin (sudah berjalan) dan dapat diwajibkan per aplikasi yang sensitif |
| 5 | Batas sesi SSO maksimum sebelum wajib login ulang? | 10 jam (satu hari kerja), dan logout otomatis bila tidak aktif mengikuti Kebijakan Keamanan |
| 6 | Data apa yang boleh diberikan ke aplikasi? | Bagian 6; NIK, alamat, rekening, dan gaji tidak pernah dibagikan |
| 7 | Bolehkan aplikasi milik vendor/pihak ketiga memakai SSO HRIS? | Boleh setelah kajian keamanan dan perjanjian kerahasiaan; data dibatasi `sub`, nama, dan username |
| 8 | Akun sistem tanpa data pegawai (mis. akun Super Admin) boleh memakai SSO? | Boleh, dengan 2FA wajib |
| 9 | Siapa yang menyimpan dan meninjau akun darurat tiap aplikasi? | EDP/IT, disimpan tertutup, ditinjau tiap 6 bulan |
| 10 | Apakah perlu halaman persetujuan ("Izinkan aplikasi X mengakses data Anda")? | Tidak untuk aplikasi internal yang didaftarkan IT; ditampilkan hanya untuk aplikasi pihak ketiga |

### Keputusan 22 Desember 2026

| No. | Keputusan |
|---|---|
| 1 | Aplikasi yang dihubungkan adalah **aplikasi internal yang dibangun sendiri oleh EDP/IT**, sehingga semuanya dapat langsung memakai OIDC. Aplikasi vendor di luar cakupan. |
| 2 | Arsitektur: **Opsi A — OIDC Provider di dalam HRIS** dengan pustaka bersertifikat (opsi yang paling aman dengan kontrol keamanan yang sudah teruji di HRIS). |
| 4 | **2FA wajib** untuk semua login SSO. Pegawai yang belum mengaktifkan 2FA diarahkan mengaktifkannya lebih dulu. |

Poin lain (3, 5–10) masih memakai usulan awal sampai diputuskan.

## 14. Acuan

- OpenID Connect Core 1.0, OpenID Connect Discovery, Back-Channel Logout 1.0.
- OAuth 2.0 (RFC 6749), PKCE (RFC 7636), OAuth 2.0 Security Best Current Practice.
- PADK OJK 43/PADK.03/2025 tentang pengamanan logic (acuan Kebijakan Keamanan HRIS).
- Dokumen terkait: `docs/prd-masa-berlaku-password.md`, `docs/integrasi-segel-dokumen.md`.

## 15. Ketergantungan: 2FA untuk Semua Pengguna

Saat ini 2FA (TOTP) hanya tersedia dan wajib untuk Super Admin. Karena SSO
mewajibkan 2FA, fitur 2FA harus dibuka lebih dulu untuk **semua pengguna
HRIS** (Tahap 0). Keputusan 22 Desember 2026:

| Topik | Keputusan |
|---|---|
| Aktivasi | Setiap pegawai **boleh** mengaktifkan 2FA sendiri di Pengaturan Akun. Sifatnya **opsional, tanpa paksaan**. Super Admin tetap wajib. |
| Saat login HRIS | Pegawai yang sudah mengaktifkan 2FA **dimintai kode 2FA setiap login**. Yang belum mengaktifkan login seperti biasa. |
| Kehilangan HP | **Reset oleh Super Admin** lewat Manajemen Pengguna. Setelah direset, akun **kembali tanpa 2FA**; pegawai dapat mengaktifkannya lagi dengan HP baru. |
| Reset password mandiri | **Ditunda.** Rancangan bila nanti dibuat: username + **kode 2FA** + **NIP atau tanggal lahir**, hanya untuk pegawai yang sudah mengaktifkan 2FA. |
| Aplikasi SSO | 2FA tetap wajib. Pegawai yang belum mengaktifkannya diarahkan ke aktivasi saat pertama kali masuk lewat SSO. |
