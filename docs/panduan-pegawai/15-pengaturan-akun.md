# 15. Pengaturan Akun

[← Daftar Menu](README.md)

Pengaturan Akun dipakai untuk mengelola **cara Anda masuk** ke HRIS dan **perangkat yang Anda pakai**.

---

## 1. Ubah Username
1. Isi **Username Baru**, minimal 3 karakter.
2. Klik **Simpan Username**.
3. Login berikutnya memakai username baru.

> Catat username baru Anda. Bila lupa, hubungi Admin Sistem.

## 2. Ubah Password
1. Isi **Password Saat Ini**.
2. Isi **Password Baru** dan **Konfirmasi Password Baru**.
3. Password baru harus memenuhi syarat berikut (daftar centang tampil saat mengetik):
   - Minimal **8 karakter** ⚙
   - Mengandung **huruf besar** (A–Z)
   - Mengandung **huruf kecil** (a–z)
   - Mengandung **angka** (0–9)
   - Mengandung **karakter spesial** (!@#$ dst.)
   - **Tidak boleh sama** dengan beberapa password terakhir ⚙
   - **Tidak boleh memuat** username atau NIP
4. Klik **Simpan Password**.

> Setelah password diganti, Anda **otomatis keluar dari semua perangkat** dan perlu login ulang. Ini mencegah orang lain yang mungkin tahu password lama tetap masuk.

**Kapan wajib ganti password?**
- Saat **pertama login**.
- Setelah password **direset** Admin Sistem.
- Saat **masa berlaku** password habis ⚙. Pita peringatan muncul beberapa hari sebelumnya.

## 3. Foto Profil (Foto Akun)
1. Klik area **Foto Profil**, lalu pilih gambar.
2. Atur posisi dengan **menggeser** gambar dan atur **Zoom**.
3. Simpan. Foto tampil di pojok kanan atas dan di [Ruang Tim](11-ruang-tim.md).
4. **Hapus Foto** untuk kembali ke inisial nama.

> Foto akun **berbeda** dengan **pas foto resmi** kepegawaian di Profil Saya. Pas foto resmi hanya bisa diubah HR atau lewat Update Data Mandiri.

## 4. Autentikasi Dua Faktor (2FA)
**Opsional** untuk pegawai, tetapi sangat disarankan. Setelah aktif, login meminta **kode 6 digit** dari aplikasi authenticator di HP, selain password.

**Cara mengaktifkan:**
1. Pasang aplikasi authenticator di HP, misalnya **Google Authenticator**, **Microsoft Authenticator**, atau **Authy**.
2. Di Pengaturan Akun, klik **Aktifkan 2FA**.
3. Pindai **kode QR** yang tampil dengan aplikasi authenticator.
4. Masukkan **kode 6 digit** dari aplikasi untuk konfirmasi.
5. Selesai. Mulai login berikutnya, kode akan diminta **setiap kali login**.

**Menonaktifkan:** di Pengaturan Akun, isi **Password Saat Ini** dan **Kode 2FA** dari aplikasi authenticator, lalu klik **Nonaktifkan**.

**HP hilang atau ganti HP:**
- **HP lama masih ada:** nonaktifkan 2FA dulu, lalu aktifkan lagi dengan HP baru.
- **HP hilang/rusak:** hubungi **Admin Sistem** untuk **reset 2FA**. Setelah direset, Anda bisa login dengan password saja dan mengaktifkan 2FA lagi. Anda menerima notifikasi bila 2FA Anda direset.

> Kode berganti setiap 30 detik. Pastikan jam di HP Anda **otomatis** (sinkron jaringan) agar kode tidak ditolak.

## 5. Passkey (Masuk Tanpa Password)
Passkey membuat Anda bisa masuk HRIS **tanpa mengetik username dan password**. Cukup pakai **sidik jari, Face ID, atau PIN layar** HP/laptop Anda. Passkey **opsional** ⚙, dan password tetap bisa dipakai sebagai cadangan.

**Cara mendaftarkan:**
1. Di Pengaturan Akun, pada kartu **Passkey**, klik **Tambah Passkey**.
2. Isi **Password Saat Ini**.
3. Beri **Nama Passkey** agar mudah dikenali, misalnya *HP Android* atau *Laptop Kantor*.
4. Klik **Lanjutkan**, lalu ikuti permintaan sidik jari, Face ID, atau PIN layar di perangkat Anda.
5. Selesai. Passkey tampil di daftar beserta tanggal ditambahkan dan terakhir dipakai.

**Cara masuk dengan passkey:**
1. Di halaman login, klik **Masuk dengan Passkey**.
2. Pilih akun Anda bila diminta, lalu verifikasi dengan sidik jari, Face ID, atau PIN layar.
3. Anda langsung masuk. **Kode 2FA tidak diminta lagi**, karena passkey sudah setara dua lapis pengaman.

> Belum ada passkey di komputer yang Anda pakai? Saat menekan **Masuk dengan Passkey**, pilih opsi memakai HP. Pindai **kode QR** yang tampil dengan HP yang sudah punya passkey. Bluetooth di komputer perlu menyala.

**Perlu diketahui:**
- Daftarkan passkey di **HP atau laptop pribadi**, bukan di komputer yang dipakai bergantian.
- Satu akun boleh punya beberapa passkey, misalnya HP dan laptop. Maksimal 10.
- Setiap kali passkey baru ditambahkan, Anda menerima **notifikasi**. Bila Anda tidak merasa menambahkannya, segera **hapus** passkey tersebut dan **ganti password**.
- Bila password Anda sudah **kedaluwarsa**, Anda tetap diminta menggantinya walau masuk dengan passkey.
- Tombol **Masuk dengan Passkey** tidak muncul bila fiturnya sedang dinonaktifkan Admin Sistem, atau browser Anda belum mendukung. Gunakan Chrome, Edge, atau Safari versi terbaru.
- Passkey hanya berfungsi di alamat resmi HRIS. Bila HRIS dibuka lewat alamat lain, passkey tidak akan muncul.

**Menghapus passkey:** klik ikon **tempat sampah** di samping passkey, lalu **Hapus**.

**HP hilang atau ganti HP:** hapus passkey perangkat lama dari daftar. Bila tidak bisa login sama sekali, hubungi **Admin Sistem** untuk **reset passkey**. Setelah direset, Anda masuk dengan password dan bisa mendaftarkan passkey baru.

## 6. Notifikasi Push
Push membuat notifikasi HRIS tampil di HP/komputer **walau aplikasi sedang tidak dibuka**.
1. Klik **Aktifkan Notifikasi Push**.
2. Saat browser meminta izin, pilih **Izinkan/Allow**.
3. Untuk mematikan, klik **Nonaktifkan Notifikasi Push**.

- Pengaturan ini berlaku **per perangkat**. Aktifkan di setiap HP/komputer yang Anda pakai.
- Muncul *"Izin notifikasi ditolak"*? Aktifkan kembali lewat pengaturan situs di browser.
- Muncul *"Browser ini tidak mendukung notifikasi push"*? Gunakan Chrome/Edge. Di iPhone, pasang dulu sebagai aplikasi (lihat bagian 7).
- Muncul *"Fitur ini belum diaktifkan oleh admin sistem"*? Push belum tersedia di kantor Anda.

## 7. Install Aplikasi (PWA)
HRIS bisa dipasang seperti aplikasi biasa: punya ikon di layar utama, terbuka tanpa bilah browser, dan bisa menerima notifikasi.

| Perangkat | Cara |
|---|---|
| **Android** | Buka di **Chrome**, lalu klik **Install Sekarang** saat tawaran muncul, atau menu ⋮ → **Install app / Tambahkan ke Layar Utama** |
| **iPhone/iPad** | Buka di **Safari** (wajib Safari), lalu ketuk **Bagikan** → **Tambah ke Layar Utama / Add to Home Screen** |
| **Komputer** | Buka di **Chrome** atau **Edge**, lalu klik **ikon install** (layar dengan panah ⊕) di ujung kanan bar alamat |

Panduan langkah demi langkah juga tersedia langsung di bagian **Install Aplikasi (PWA)** di halaman Pengaturan Akun.

## 8. Tema Terang/Gelap
Klik ikon **matahari/bulan** di pojok kanan atas. Ikon ini juga tersedia di halaman login. Pilihan tema tersimpan di perangkat Anda.
