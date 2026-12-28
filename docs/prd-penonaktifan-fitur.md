# PRD — Penonaktifan Fitur Sementara

| | |
|---|---|
| **Modul** | Sistem / Pengaturan Fitur |
| **Status dokumen** | v0.2 — keputusan bagian 10 sudah dijawab (22 Desember 2026), siap dikerjakan |
| **Tanggal** | 22 Desember 2026 |
| **Pengguna fitur** | SuperAdmin |
| **Terdampak** | Seluruh pegawai, termasuk HR Admin yang juga pegawai |

---

## 1. Latar Belakang

Beberapa menu di HRIS sudah tampil di sidebar pegawai padahal fiturnya belum
siap dipakai (misalnya **Self Assessment** yang masih menunggu PRD KPI), atau
sesekali perlu ditutup sementara karena sedang diperbaiki.

Saat ini pilihannya hanya dua, dan keduanya kurang baik:

- **Menu dihapus dari sidebar.** Pegawai tidak tahu fitur itu akan ada, dan
  menu harus ditambahkan lagi lewat perubahan kode saat siap.
- **Menu dibiarkan terbuka.** Pegawai bisa masuk ke halaman yang belum
  selesai, mengisi data yang belum benar, atau menemui error.

Fitur ini memberi pilihan ketiga: **menu tetap terlihat, tetapi dikunci**,
lengkap dengan keterangan bahwa fitur sedang dalam pengembangan. SuperAdmin
bisa membuka dan mengunci kembali kapan saja tanpa perubahan kode dan tanpa
deploy ulang.

## 2. Tujuan

1. SuperAdmin dapat **menonaktifkan satu fitur sementara** lewat satu tombol.
2. Menu fitur yang nonaktif **tetap tampil** di sidebar pegawai, dengan tanda
   bahwa fitur belum bisa dipakai.
3. Fitur yang nonaktif **benar-benar tidak bisa diakses**, termasuk lewat URL
   langsung, tautan notifikasi, dan kartu di dashboard.
4. Pegawai mendapat **keterangan yang jelas**, bukan halaman error.
5. SuperAdmin **tetap bisa membuka** fitur yang nonaktif untuk menguji.
6. Fitur bisa diaktifkan kembali **secara manual** atau **otomatis pada tanggal
   dan jam tertentu**.
7. Saat fitur aktif kembali, SuperAdmin bisa memilih untuk **mengumumkannya**
   ke seluruh pegawai lewat menu Pengumuman.

### Di luar cakupan

- Mengatur fitur per bagian atau per pegawai (semua pegawai diperlakukan sama,
  termasuk HR Admin).
- Menonaktifkan menu admin. Menu admin tetap dibatasi lewat Manajemen Akses HR.
- Menghentikan pengingat dan penjadwal milik fitur (lihat bagian 6 poin 5).
- Mode pemeliharaan untuk seluruh aplikasi sekaligus.
- Menyembunyikan menu sepenuhnya (itu tetap lewat kode atau hak akses HR).

## 3. Istilah

| Istilah | Arti |
|---|---|
| **Aktif** | Fitur berjalan normal. Ini status bawaan semua fitur. |
| **Dalam Pengembangan** | Fitur belum pernah dirilis atau masih dibangun. Menu ditandai **"Segera Hadir"**. |
| **Pemeliharaan** | Fitur yang sudah dipakai, tetapi ditutup sementara untuk perbaikan. Menu ditandai **"Pemeliharaan"**. |

Dua status nonaktif dibedakan hanya agar kalimat untuk pegawai tepat.
Perilaku penguncian keduanya sama.

## 4. Fitur yang Bisa Dinonaktifkan

Daftar tetap (ditentukan di kode), bukan bebas diisi. Setiap fitur mencakup
menu, halaman, dan sub-halamannya.

| Fitur | Menu pegawai | Catatan |
|---|---|---|
| Ajukan Izin | `/pegawai/ajukan-izin` | Lihat peringatan di bagian 7 |
| Riwayat Izin | `/pegawai/riwayat-izin` | |
| Klaim Kesehatan | `/pegawai/klaim-kesehatan` (+ Pemeriksaan/Pembayaran Klaim) | |
| Slip Gaji | `/pegawai/slip-gaji` | |
| Self Assessment | `/pegawai/self-assessment` | Kandidat pertama: status **Dalam Pengembangan** |
| Approval Center | `/pegawai/approval-center` | Lihat peringatan di bagian 7 |
| Ruang Tim | `/pegawai/ruang-tim` | |
| Pengumuman | `/pegawai/pengumuman` | Jendela wajib baca ikut dimatikan selama nonaktif |
| Pinjam Mobil | `/pegawai/kendaraan` (+ Kelola Kendaraan) | |
| Perpustakaan | `/pegawai/perpustakaan` | |
| Riwayat Absensi | `/pegawai/absensi` | |

**Tidak bisa dinonaktifkan** (menu inti, supaya pegawai tidak terkunci dari
akunnya sendiri atau tidak bisa melapor): Dashboard, Profil Saya, Pengaturan
Akun, Aktivitas Login, Pusat Bantuan, dan **Laporkan Kendala**.

> Keputusan: hanya menu **sisi pegawai**. Menu admin sudah bisa dibatasi
> lewat Manajemen Akses HR.

## 5. Pengalaman Pengguna

### 5.1 SuperAdmin — halaman Pengaturan Fitur

Menu baru **Monitoring System → Pengaturan Fitur**, berisi tabel:

| Fitur | Status | Keterangan untuk pegawai | Perkiraan tersedia | Aksi |
|---|---|---|---|---|
| Self Assessment | 🔒 Dalam Pengembangan · aktif otomatis 4 Jan 2027, 08.00 | "Fitur ini sedang disiapkan…" | Januari 2027 | Ubah · Aktifkan |
| Slip Gaji | ✅ Aktif | — | — | Nonaktifkan |

Saat menekan **Nonaktifkan**, muncul dialog berisi:

- **Status:** Dalam Pengembangan atau Pemeliharaan.
- **Keterangan untuk pegawai** (opsional, maks. 200 karakter). Kalau kosong,
  dipakai kalimat bawaan sesuai status.
- **Perkiraan tersedia** (opsional), berupa tanggal atau teks bebas seperti
  "Januari 2027". Hanya untuk ditampilkan, tidak mengaktifkan otomatis.
- **Aktif kembali:**
  - **Manual** (bawaan): fitur tetap nonaktif sampai SuperAdmin menekan Aktifkan.
  - **Otomatis pada** tanggal dan jam tertentu (minimal 5 menit dari sekarang).
    Di halaman keterangan pegawai, tanggal ini ditampilkan sebagai
    "Tersedia mulai 4 Januari 2027, 08.00" menggantikan teks perkiraan.
- **Umumkan saat aktif kembali** (centang, opsional). Lihat 5.6.
- **Peringatan dampak** khusus untuk fitur di bagian 7.
- Tombol **Nonaktifkan** dengan konfirmasi.

Jadwal aktif otomatis dan pilihan umumkan bisa diubah lewat **Ubah** selama
fitur masih nonaktif.

**Aktifkan** (manual) membuka dialog konfirmasi singkat dengan centang
**Umumkan ke pegawai** (terisi sesuai pilihan sebelumnya). Fitur yang punya
jadwal otomatis tetap bisa diaktifkan manual lebih awal; jadwalnya dibatalkan.

Status dan perubahan langsung berlaku untuk semua pegawai tanpa perlu logout.

### 5.2 Pegawai — sidebar

Menu fitur yang nonaktif:

- Tetap di posisinya, tampil **sedikit redup** dengan ikon gembok kecil dan
  label **"Segera Hadir"** atau **"Pemeliharaan"**.
- Badge angka (misalnya jumlah belum dibaca) disembunyikan.
- Saat diklik, pegawai dibawa ke halaman keterangan (5.3), bukan ke fitur.

### 5.3 Pegawai — halaman keterangan

Tampil jika pegawai membuka fitur yang nonaktif dari mana pun (menu, URL
langsung, tautan notifikasi, bookmark, kartu dashboard):

```
        [ikon]  Self Assessment sedang dalam pengembangan

        Fitur ini sedang disiapkan dan belum dapat digunakan.
        Perkiraan tersedia: Januari 2027.

        [ Kembali ke Dashboard ]
```

Untuk status Pemeliharaan, judulnya **"… sedang dalam pemeliharaan"** dengan
kalimat bawaan "Fitur ini sedang diperbaiki sementara. Data Anda tetap aman."

### 5.4 Pegawai — tempat lain

- **Kartu dashboard** yang mengarah ke fitur nonaktif (misalnya Akses Cepat
  Izin) ikut tampil redup dengan label yang sama.
- **Notifikasi** lama tetap ada di daftar notifikasi, tetapi tautannya
  membuka halaman keterangan.
- **Pusat Bantuan** tidak diubah.

### 5.5 SuperAdmin saat menguji

SuperAdmin tetap bisa membuka fitur yang nonaktif. Di bagian atas halaman fitur
tampil pita kuning: *"Fitur ini sedang nonaktif untuk pegawai. Anda melihatnya
sebagai SuperAdmin."*

### 5.6 Mengumumkan fitur aktif kembali

Kalau pilihan **Umumkan** dicentang, begitu fitur aktif (manual maupun
otomatis) sistem langsung **menerbitkan pengumuman** lewat menu Pengumuman:

- **Kategori:** Pembaruan Sistem. **Sasaran:** semua pengguna.
- **Judul bawaan:** "Fitur Self Assessment sudah dapat digunakan".
- **Isi bawaan:** "Fitur Self Assessment kini sudah dapat digunakan melalui
  menu Self Assessment. Terima kasih atas kesabarannya." Judul dan isi bisa
  diubah di dialog Nonaktifkan/Ubah/Aktifkan sebelum disimpan.
- **Pengirim:** unit "Admin Sistem", dicatat atas nama SuperAdmin yang
  mengatur, dengan tautan langsung ke fitur tersebut.
- Notifikasi dan push terkirim seperti pengumuman biasa. Tidak wajib baca dan
  tidak disematkan sebagai Penting.
- Kalau penerbitan pengumuman gagal, fitur **tetap aktif**; kegagalan dicatat
  di Log Aktivitas dan pengumuman tertinggal sebagai **draf** di Kelola
  Pengumuman untuk diterbitkan manual.

## 6. Aturan Penguncian

Penguncian harus di sisi server, bukan hanya menyembunyikan tombol:

1. **Halaman.** Semua URL di bawah jalur fitur dialihkan ke halaman keterangan.
2. **Aksi dan API.** Server action dan route API milik fitur menolak dengan
   pesan "Fitur sedang nonaktif". Ini mencegah formulir yang masih terbuka di
   tab lain tetap terkirim.
3. **Pengecualian SuperAdmin.** SuperAdmin selalu lolos (bagian 5.5).
   HR Admin yang juga pegawai **ikut terkunci** seperti pegawai lain.
4. **Data tidak berubah.** Menonaktifkan fitur tidak menghapus atau mengubah
   data apa pun. Begitu diaktifkan, semuanya kembali seperti sebelumnya.
5. **Tugas otomatis.** Pengingat dan penjadwal milik fitur yang nonaktif
   (misalnya jadwal tayang pengumuman, pengingat sertifikasi) **tetap
   berjalan**, supaya tidak ada yang tertunda menumpuk. Yang dikunci hanya
   akses pegawai ke fiturnya.
6. **Aktif otomatis.** Penjadwal memeriksa setiap menit dan mengaktifkan fitur
   yang jadwalnya sudah lewat, lalu menerbitkan pengumuman kalau dipilih.
   Kalau server mati saat jadwal tiba, fitur diaktifkan begitu server
   menyala kembali.

## 7. Peringatan Dampak

Beberapa fitur saling bergantung. Dialog Nonaktifkan menampilkan peringatan
khusus untuk fitur berikut:

| Fitur | Peringatan |
|---|---|
| **Approval Center** | "Pengajuan yang sedang menunggu persetujuan tidak bisa diproses selama nonaktif. Saat ini ada **N** pengajuan menunggu." Izin Lembur yang tidak diproses 24 jam bisa **ditolak otomatis**. |
| **Ajukan Izin** | "Pegawai tidak bisa mengajukan izin apa pun, termasuk izin harian (terlambat, pulang cepat, meninggalkan kantor) yang harus diajukan hari itu juga." |
| **Pengumuman** | "Jendela wajib baca tidak muncul selama nonaktif. Pengumuman wajib baca yang belum dikonfirmasi akan muncul lagi setelah diaktifkan." |

## 8. Data dan Pencatatan

**Tabel baru `feature_flags`** (satu baris per fitur yang pernah diubah):

| Kolom | Isi |
|---|---|
| `key` | Kunci fitur, misalnya `self-assessment` (unik) |
| `status` | `AKTIF` / `PENGEMBANGAN` / `PEMELIHARAAN` |
| `message` | Keterangan untuk pegawai (opsional) |
| `availableText` | Perkiraan tersedia (opsional) |
| `activateAt` | Jadwal aktif otomatis (kosong = manual) |
| `announceOnActivate` | Umumkan saat aktif kembali (ya/tidak) |
| `announceTitle`, `announceBody` | Teks pengumuman yang sudah disesuaikan (opsional; kosong = teks bawaan) |
| `updatedAt`, `updatedByUserId` | Siapa dan kapan terakhir mengubah |

Fitur yang tidak punya baris dianggap **Aktif**. Daftar fitur, jalur URL, dan
kalimat bawaan disimpan di kode (`lib/feature-flags.ts`).

**Log Aktivitas** mencatat setiap perubahan, misalnya:
`SuperAdmin menonaktifkan fitur Self Assessment (Dalam Pengembangan, aktif
otomatis 4 Jan 2027 08.00)`, `SuperAdmin mengaktifkan kembali fitur Self
Assessment`, dan `Sistem mengaktifkan fitur Self Assessment sesuai jadwal`.

**Kinerja.** Status fitur dibaca di setiap halaman pegawai, jadi disimpan di
cache memori server dan diperbarui begitu SuperAdmin mengubahnya. Tidak ada
query tambahan yang terasa bagi pegawai.

## 9. Kriteria Selesai

1. SuperAdmin bisa menonaktifkan dan mengaktifkan setiap fitur di bagian 4.
   Menu inti tidak punya tombol Nonaktifkan.
2. Menu fitur nonaktif tetap tampil di sidebar pegawai (desktop dan mobile),
   redup, bergembok, dan berlabel sesuai status.
3. Membuka fitur nonaktif lewat menu, URL langsung, tautan notifikasi, atau
   kartu dashboard selalu menampilkan halaman keterangan.
4. Mengirim formulir fitur nonaktif dari tab yang sudah terbuka ditolak server
   dengan pesan yang jelas.
5. SuperAdmin tetap bisa membuka fitur nonaktif dan melihat pita peringatan.
6. Perubahan berlaku untuk pegawai yang sedang login tanpa perlu logout.
7. Setiap perubahan tercatat di Log Aktivitas.
8. Mengaktifkan kembali mengembalikan fitur seperti semula, tanpa kehilangan
   data.
9. Fitur dengan jadwal aktif otomatis menjadi aktif dalam 1 menit setelah
   waktunya, dan halaman keterangan menampilkan tanggal tersebut.
10. Kalau Umumkan dipilih, pengumuman terbit sekali (tidak dobel) saat fitur
    aktif, baik manual maupun otomatis.
11. HR Admin yang juga pegawai melihat menu terkunci seperti pegawai lain.

## 10. Keputusan

| No | Pertanyaan | Keputusan |
|---|---|---|
| 1 | HR Admin yang juga pegawai | **Ikut terkunci** seperti pegawai lain |
| 2 | Cakupan menu | **Menu pegawai saja** |
| 3 | Cara aktif kembali | **Manual, atau otomatis pada tanggal/jam tertentu** |
| 4 | Pengingat/penjadwal milik fitur | **Tetap berjalan**; yang dikunci hanya akses pegawai |
| 5 | Pemberitahuan saat aktif kembali | **Ada opsi "Umumkan"** yang menerbitkan pengumuman ke semua pengguna |
| 6 | Daftar fitur di bagian 4 | Dipakai sesuai tabel bagian 4 |

## 11. Perkiraan Pengerjaan

Ukuran kecil. Satu tabel baru, satu halaman pengaturan, satu halaman
keterangan, penyesuaian sidebar dan kartu dashboard, pemeriksaan di proxy dan
di aksi server tiap fitur, penjadwal aktif otomatis, dan penerbitan
pengumuman. Perkiraan **2 hari kerja** termasuk pengujian.
