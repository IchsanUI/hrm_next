# Panduan Pegawai — HRIS Perumda BPR Bank Gresik

Kumpulan panduan per menu untuk **pegawai**. Setiap file membahas satu menu di sidebar, berurutan dari atas ke bawah. Panduan ini menjadi bahan buku saku atau buku pedoman aplikasi.

> **Tanda ⚙** menandai ketentuan yang **dapat diubah** oleh HR/Admin lewat menu pengaturan. Nilai yang berlaku di kantor bisa berbeda dari contoh di panduan. Sesuaikan sebelum dicetak, atau sebutkan secara umum.
>
> **Menu bergembok 🔒** berarti fitur sedang dalam pengembangan atau pemeliharaan. Saat dibuka, muncul keterangan dan perkiraan waktu tersedia. Data Anda di fitur tersebut tetap aman.

---

## Daftar Menu

| No | Menu | File | Isi singkat |
|---|---|---|---|
| 1 | Dashboard | [01-dashboard.md](01-dashboard.md) | Ringkasan harian: absensi hari ini, sisa cuti, akses cepat izin |
| 2 | Profil Saya | [02-profil-saya.md](02-profil-saya.md) | Data kepegawaian, pribadi, keluarga, dokumen, riwayat, sertifikasi |
| 3 | Riwayat Absensi | [03-riwayat-absensi.md](03-riwayat-absensi.md) | Data tap fingerprint masuk/pulang |
| 4 | Ajukan Izin | [04-ajukan-izin.md](04-ajukan-izin.md) | Panduan lengkap semua jenis izin & cuti beserta alurnya |
| 5 | Riwayat Izin | [05-riwayat-izin.md](05-riwayat-izin.md) | Memantau dan menghapus pengajuan izin |
| 6 | Klaim Kesehatan | [06-klaim-kesehatan.md](06-klaim-kesehatan.md) | Penggantian biaya berobat & plafon keluarga |
| 7 | Slip Gaji | [07-slip-gaji.md](07-slip-gaji.md) | Melihat dan mengunduh slip gaji |
| 8 | Dokumen Saya | [08-dokumen-saya.md](08-dokumen-saya.md) | Surat Keterangan Kerja (SKK) & verifikasi QR |
| 9 | Self Assessment | [09-self-assessment.md](09-self-assessment.md) | Dalam pengembangan |
| 10 | Approval Center | [10-approval-center.md](10-approval-center.md) | Untuk penyetuju & Pegawai Pengganti |
| 11 | Ruang Tim | [11-ruang-tim.md](11-ruang-tim.md) | Kabar dan obrolan satu bagian |
| 12 | Pengumuman | [12-pengumuman.md](12-pengumuman.md) | Pengumuman kantor & notifikasi pribadi |
| 13 | Pinjam Mobil | [13-pinjam-mobil.md](13-pinjam-mobil.md) | Booking mobil dinas |
| 14 | Perpustakaan | [14-perpustakaan.md](14-perpustakaan.md) | Peraturan OJK, Peraturan Perusahaan, SOP, Surat Edaran |
| 15 | Pengaturan Akun | [15-pengaturan-akun.md](15-pengaturan-akun.md) | Username, kata sandi, foto, 2FA, passkey, notifikasi push, install aplikasi |
| 16 | Aktivitas Login | [16-aktivitas-login.md](16-aktivitas-login.md) | Riwayat login & lapor login mencurigakan |
| 17 | Pusat Bantuan | [17-pusat-bantuan.md](17-pusat-bantuan.md) | Tanya-jawab per topik |
| 18 | Laporkan Kendala | [18-laporkan-kendala.md](18-laporkan-kendala.md) | Melaporkan error atau masalah aplikasi |

Sebagian menu hanya muncul untuk pegawai tertentu. Contohnya Approval Center (penyetuju & Pegawai Pengganti) atau Kelola Kendaraan (Petugas Kendaraan). Lihat [Tugas Tambahan](#tugas-tambahan).

---

## Wajib Diketahui Setiap Pegawai

1. **Ganti kata sandi awal** saat pertama login. Jangan pernah membagikan kata sandi ke siapa pun.
2. **Tap fingerprint saat datang dan pulang setiap hari kerja.** Hari kerja tanpa tap dan tanpa izin yang disetujui dihitung **tidak hadir**.
3. **Setiap ketidakhadiran, keterlambatan, atau pulang cepat wajib diajukan izinnya** lewat HRIS, sesuai jenisnya. Lihat [Ajukan Izin](04-ajukan-izin.md).
4. **Perhatikan batas jam pengajuan** ⚙. Izin harian (Terlambat, Pulang Cepat, Sakit, dll.) bisa ditolak sistem bila diajukan melewati jam yang ditentukan.
5. **Baca pengumuman wajib baca.** Pengumuman ini muncul sebagai jendela saat aplikasi dibuka, dan waktu bacanya tercatat.
6. **Aktifkan Notifikasi Push** dan **pasang aplikasi di HP** supaya tidak ketinggalan kabar persetujuan, slip gaji, dan pengumuman.
7. **Periksa data diri di Profil Saya.** Bila ada yang salah, sampaikan ke HR.
8. **Laporkan login mencurigakan** lewat Aktivitas Login → **Ini bukan saya**, lalu segera ganti kata sandi.
9. **Gunakan Laporkan Kendala** bila menemukan error, dan sertakan screenshot.

---

## Login & Keamanan (ringkas)

- Login memakai **username** dan **kata sandi**, dengan verifikasi anti-bot.
- **Salah kata sandi 5 kali** membuat akun **terkunci**. Hubungi Admin Sistem untuk membukanya.
- **Wajib ganti kata sandi** saat pertama login, setelah direset admin, atau bila masa berlakunya habis ⚙.
- **Lupa kata sandi:** hubungi Admin Sistem. Reset mandiri belum tersedia.
- **Logout otomatis** terjadi bila tidak ada aktivitas selama waktu tertentu (bawaan 15 menit ⚙). Sebelumnya muncul hitung mundur, dan Anda bisa klik **Tetap Masuk**.
- **2FA (opsional)** menambah kode 6 digit dari aplikasi authenticator saat login. Lihat [Pengaturan Akun](15-pengaturan-akun.md#4-autentikasi-dua-faktor-2fa).
- **Passkey (opsional)** membuat Anda bisa masuk tanpa password, cukup sidik jari, Face ID, atau PIN layar HP/laptop. Lihat [Pengaturan Akun](15-pengaturan-akun.md#5-passkey-masuk-tanpa-password).
- **Tema terang/gelap** diubah lewat ikon matahari/bulan di kanan atas.
- **Lonceng notifikasi** ada di kanan atas. Angka merah menandai notifikasi yang belum dibaca.

---

## Tugas Tambahan

Sebagian pegawai mendapat tugas tambahan. Menu terkait **muncul otomatis** setelah ditunjuk, jadi tidak perlu meminta akses.

| Tugas | Menu | Yang dilakukan |
|---|---|---|
| **Penyetuju izin** (Kepala Bagian, Direktur, pejabat yang ditunjuk) | Approval Center | Menyetujui/menolak pengajuan izin. Lihat [10-approval-center.md](10-approval-center.md) |
| **Pegawai Pengganti** | Approval Center | Menyatakan bersedia/tidak bersedia menggantikan rekan |
| **Penyetuju Payroll / Nota Dinas** | Approval Center | Meninjau dan memutuskan payroll atau Nota Dinas klaim |
| **Petugas Kendaraan** | Kelola Kendaraan | Menyetujui booking mobil, menugaskan sopir, mencatat serah-terima kunci |
| **Sopir** | Pinjam Mobil → Tugas Menyopir Anda | Melihat jadwal menyopir |
| **Petugas Klaim** | Pemeriksaan Klaim | Memeriksa klaim kesehatan, lalu menyusun Nota Dinas |
| **Accounting** | Pembayaran Klaim | Mencatat transfer pembayaran klaim |
| **Penandatangan SKK** | Dokumen Saya → Menunggu Tanda Tangan Anda | Meninjau surat, lalu Setujui & Tandatangani atau Tolak |

> Tidak ada yang bisa menyetujui pengajuannya sendiri. Bila Anda pejabat di salah satu tahap pengajuan Anda, tahap itu otomatis dilewati.

---

## Butuh Bantuan?

| Kebutuhan | Ke mana |
|---|---|
| Cara memakai fitur | [Pusat Bantuan](17-pusat-bantuan.md) |
| Error/masalah aplikasi | [Laporkan Kendala](18-laporkan-kendala.md) |
| Akun terkunci, lupa kata sandi, reset 2FA | Admin Sistem |
| Data diri salah, saldo cuti, slip gaji, surat keterangan | HR |
