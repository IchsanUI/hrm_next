# PRD — Pengumuman

| | |
|---|---|
| **Modul** | Komunikasi / Pengumuman |
| **Status dokumen** | **v1.0 — Fase 1, 2, dan 3 terimplementasi (9 Desember 2026)**. Catatan: gambar tampil sebagai lampiran di bawah isi (bukan disisipkan di tengah teks); format isi = paragraf, daftar "- ", **tebal**, dan tautan otomatis; lampiran tidak ikut disalin saat "Salin". |
| **Tanggal** | 8 Desember 2026 |
| **Tahap pertama** | Hanya **SuperAdmin** yang dapat membuat pengumuman |
| **Tahap berikutnya** | Dibuka untuk **HR Admin / Personalia** dengan batasan (bagian 6) |
| **Pemangku kepentingan** | SuperAdmin/TI, SDM/Personalia, Direksi, seluruh pegawai |

> Angka dan batasan di dokumen ini adalah usulan. Bagian yang perlu keputusan
> dikumpulkan di **bagian 12 (Pertanyaan Terbuka)**.

---

## 1. Latar Belakang

Informasi untuk pegawai (pembaruan sistem, jadwal pemeliharaan, pengumuman
kepegawaian) saat ini disampaikan di luar HRIS (grup chat, surat edaran), sehingga:

- tidak semua pegawai menerima, dan tidak ada bukti siapa sudah membaca;
- tidak bisa ditujukan ke kelompok tertentu (satu bagian, atau beberapa orang);
- informasi hilang tertimbun percakapan dan sulit dicari kembali.

HRIS sudah memiliki dasar yang dapat dipakai ulang: notifikasi dalam aplikasi,
Web Push ke perangkat, dan pengiriman massal (`createNotificationForUsers`). Fitur
ini menambahkan **lapisan pengumuman**: dibuat satu kali, ditujukan ke sasaran
tertentu, tampil jelas, dan terlacak pembacaannya.

## 2. Tujuan

1. SuperAdmin dapat menulis pengumuman dan menentukan **siapa penerimanya**:
   semua pengguna, bagian tertentu, atau orang tertentu.
2. Penerima **melihat pengumuman dengan jelas** (notifikasi, push, dan tampil di
   dashboard), tanpa harus mencari.
3. Pengirim dapat **melihat siapa yang sudah membaca**.
4. Arsip pengumuman tersimpan dan dapat dicari kembali.
5. Rancangan sejak awal **siap dipakai HR/Personalia** dengan hak yang lebih
   terbatas, tanpa perlu membangun ulang.

**Bukan tujuan (fase ini):** obrolan dua arah/komentar, kirim email atau WhatsApp,
survei/polling, penjadwalan berulang. (Ruang Tim yang sudah ada tetap terpisah.)

## 3. Pengguna dan Peran

| Peran | Kebutuhan |
|---|---|
| **SuperAdmin** | Membuat, mengubah, menjadwalkan, menarik pengumuman ke siapa pun; melihat statistik baca. |
| **HR Admin / Personalia** *(tahap berikutnya)* | Membuat pengumuman kepegawaian dalam batas yang ditetapkan (bagian 6). |
| **Pegawai / semua pengguna** | Menerima, membaca, dan mencari kembali pengumuman yang ditujukan kepadanya. |

## 4. Konsep Utama

### 4.1 Isi pengumuman

| Field | Keterangan |
|---|---|
| **Judul** | Singkat, wajib (maks. ±100 karakter) |
| **Isi** | Teks kaya sederhana: paragraf, tebal, daftar, tautan, dan **gambar** (diunggah lewat sistem, bukan tautan luar). Tanpa HTML bebas (disaring demi keamanan). |
| **Kategori** | Pembaruan Sistem, Pemeliharaan, Kepegawaian, Umum, Mendesak |
| **Prioritas tampilan** | Biasa / Penting (disematkan di atas dashboard) |
| **Lampiran** | Opsional, PDF (mis. surat edaran), batas ukuran sama seperti Perpustakaan |
| **Tautan terkait** | Opsional (halaman di HRIS yang relevan) |
| **Jadwal tayang** | Langsung, atau pada tanggal/jam tertentu |
| **Berakhir** | Opsional: setelah tanggal ini pengumuman tidak lagi disematkan (tetap ada di arsip) |

### 4.2 Sasaran penerima

Satu pengumuman dapat memiliki **satu mode sasaran**:

| Mode | Arti |
|---|---|
| **Semua pengguna** | Seluruh akun aktif |
| **Bagian tertentu** | Pilih satu atau beberapa bagian/departemen; semua pegawai aktif di bagian itu |
| **Orang tertentu** | Pilih satu atau beberapa pegawai (pencarian nama/NIP) |
| **Peran tertentu** *(opsional)* | Mis. hanya HR Admin, hanya SuperAdmin (untuk info teknis) |

Aturan:
- Penerima ditetapkan **saat terbit** (snapshot daftar penerima). Pegawai yang
  pindah bagian sesudahnya tidak ikut berubah; pegawai baru tidak menerima
  pengumuman lama, tetapi pengumuman "Semua pengguna" yang masih aktif tetap
  tampil di dashboard-nya.
- Sebelum terbit, **pratinjau jumlah penerima** ("akan dikirim ke 142 orang").
- Akun nonaktif tidak menerima.

### 4.3 Cara penyampaian

1. **Notifikasi dalam aplikasi** (lonceng) — memakai notifikasi yang sudah ada.
2. **Web Push** ke perangkat yang sudah berlangganan — memakai infrastruktur yang sudah ada.
3. **Kartu di dashboard** — pengumuman "Penting" disematkan di atas dashboard
   sampai dibaca atau sampai berakhir.
4. **Halaman Pengumuman** — daftar seluruh pengumuman untuk pengguna (arsip,
   pencarian, filter kategori), baik di sisi pegawai maupun admin.
5. **Wajib baca** *(opsional per pengumuman, hanya SuperAdmin)* — muncul sebagai
   jendela saat membuka aplikasi sampai pengguna menekan "Saya sudah membaca".
   Dipakai hemat, mis. perubahan kebijakan atau pemeliharaan mendesak.

## 5. Alur

### 5.1 Membuat dan mengirim (SuperAdmin)

1. Menu **Pengumuman → Buat Pengumuman**.
2. Mengisi judul, isi, kategori, prioritas, lampiran (opsional).
3. Memilih sasaran (semua / bagian / orang), melihat **jumlah penerima**.
4. Memilih penyampaian (notifikasi + push default aktif; wajib baca opsional) dan
   jadwal tayang.
5. **Pratinjau** persis tampilan penerima.
6. **Terbitkan** atau **Simpan draf**. Pengumuman yang sudah terbit tidak dapat
   dikirim ulang ke sasaran berbeda; perubahan isi menampilkan tanda "Diperbarui"
   dan (opsional) memberi notifikasi ulang.

### 5.2 Menerima dan membaca (pegawai)

1. Mendapat notifikasi/push; membuka lonceng atau dashboard.
2. Membuka pengumuman → otomatis tercatat **sudah dibaca** (waktu baca).
3. Dapat membuka lagi dari halaman Pengumuman kapan saja selama pengumuman belum
   ditarik.

### 5.3 Memantau

- Admin melihat tiap pengumuman: jumlah penerima, **sudah/ belum baca**, daftar
  nama beserta waktu baca, dan filter "belum baca" (untuk ditindaklanjuti).
- Tombol **Ingatkan yang belum membaca** mengirim notifikasi ulang hanya kepada
  yang belum membaca (dibatasi, mis. maksimal sekali per hari).

### 5.4 Menarik / mengakhiri

- **Tarik pengumuman** (batal tayang): hilang dari penerima, tetap tersimpan di
  arsip admin dengan alasan penarikan.
- Pengumuman otomatis tidak lagi disematkan setelah tanggal berakhir.

### 5.5 Status

`Draf → Terjadwal → Terbit → Berakhir` dan `Ditarik`. (Bila nanti dibuka untuk HR
dengan persetujuan: `Menunggu persetujuan → Terbit / Ditolak`.)

## 6. Hak Akses: SuperAdmin vs HR/Personalia

Tahap pertama hanya SuperAdmin. Tabel berikut adalah **usulan batasan untuk HR**
saat dibuka nanti, dan ditulis sekarang agar rancangan data/izin sudah siap.

| Kemampuan | SuperAdmin | HR / Personalia (usulan) |
|---|:---:|---|
| Kategori **Pembaruan Sistem** & **Pemeliharaan** | ✅ | ❌ (khusus SuperAdmin/TI) |
| Kategori **Kepegawaian**, **Umum** | ✅ | ✅ |
| Kategori **Mendesak** | ✅ | ✅ dengan batas jumlah |
| Sasaran **Semua pengguna** | ✅ langsung | ✅ **langsung, tanpa persetujuan** (keputusan; dikendalikan lewat pratinjau, batas harian, dan audit) |
| Sasaran **Bagian tertentu** | ✅ | ✅ |
| Sasaran **Orang tertentu** | ✅ | ✅ |
| Sasaran **Peran** (HR/SuperAdmin) | ✅ | ❌ |
| **Wajib baca** (jendela) | ✅ | ✅ (diputuskan boleh, tanpa pembatasan tambahan) |
| **Disematkan** di dashboard | ✅ | ✅, maksimal sekian pengumuman aktif sekaligus |
| Lampiran | ✅ | ✅ (PDF) — wajib sejak fase 1 |
| Menjadwalkan | ✅ | ✅ |
| Mengubah/menarik pengumuman | Semua | **Hanya miliknya sendiri** |
| Melihat statistik baca | Semua | **Hanya miliknya sendiri** |
| Batas kirim | Tidak dibatasi | **5 pengumuman per hari** (disetujui) agar tidak menjadi spam |
| Jejak audit | ✅ | ✅ (pengirim tercatat dan terlihat penerima) |

Prinsip: **pengirim selalu tampil** (nama unit, mis. "Personalia" atau "Admin Sistem",
beserta **nama pembuatnya**) dan semua pengiriman tercatat di Log Aktivitas. Mengakses fitur ini bagi HR diatur
lewat **grup menu** pada pengaturan Akses HR yang sudah ada (HR hanya melihat menu
Pengumuman bila SuperAdmin memberikannya).

## 7. Kebutuhan Fungsional

### 7.1 Admin (SuperAdmin; HR di tahap berikutnya)
- Daftar pengumuman dengan filter status, kategori, tanggal, pencarian.
- Form buat/ubah dengan pratinjau, pilih sasaran, hitung penerima.
- Draf, jadwal tayang, tarik, duplikat (untuk pengumuman serupa).
- Detail statistik baca dan tombol ingatkan.
- Template cepat (mis. "Pemeliharaan sistem", "Pembaruan versi") yang mengisi
  judul dan kerangka isi.

### 7.2 Pegawai
- Kartu pengumuman "Penting" di dashboard.
- Halaman **Pengumuman** (arsip) dengan penanda belum dibaca, filter kategori,
  pencarian.
- Jendela wajib baca bila ada.
- Notifikasi dan push yang mengarah langsung ke pengumuman.

### 7.3 Sistem
- Penerbitan terjadwal (tugas berkala memeriksa pengumuman yang jatuh tempo).
- Pengiriman massal bertahap (mengikuti batch push yang sudah ada) agar tidak
  menahan permintaan pengguna.
- Penyaringan isi (anti-XSS) dan validasi tautan/lampiran.
- Catatan baca per penerima.
- Jejak audit: buat, ubah, terbit, tarik, kirim ulang pengingat.

## 8. Model Data (usulan, tingkat tinggi)

| Entitas | Isi utama |
|---|---|
| `Announcement` | Judul, isi, kategori, prioritas, tautan, jadwal tayang, tanggal berakhir, wajib baca, status, pembuat, pengirim tampilan, waktu terbit/tarik, alasan tarik |
| `AnnouncementAttachment` | Pengumuman, nama berkas, lokasi penyimpanan, ukuran |
| `AnnouncementTarget` | Pengumuman, mode (SEMUA / BAGIAN / ORANG / PERAN), nilai sasaran (id bagian/pegawai/peran) |
| `AnnouncementRecipient` | Pengumuman, pengguna (snapshot saat terbit), `readAt`, `acknowledgedAt`, waktu pengingat terakhir |

Notifikasi dalam aplikasi memakai tabel `Notification` yang sudah ada dengan
tautan ke halaman pengumuman.

## 9. Kebutuhan Nonfungsional

- **Keamanan:** isi disaring (tanpa script/HTML berbahaya); hanya penerima dan
  admin berwenang yang dapat membuka pengumuman bersasaran terbatas; lampiran
  diakses lewat pemeriksaan hak, bukan URL publik.
- **Kinerja:** kirim ke seluruh pengguna (ratusan) selesai tanpa membuat halaman
  admin menggantung (pengiriman di latar belakang, status progres).
- **Keandalan:** kegagalan push tidak menggagalkan pengumuman (notifikasi dan
  kartu dashboard tetap muncul).
- **Perangkat:** nyaman dibaca dan dibuat dari HP.
- **Kesesuaian:** pengumuman resmi (kebijakan, surat edaran) menyimpan versi dan
  waktu terbit sebagai bukti.
- **Retensi:** pegawai melihat arsip 3 bulan terakhir; data tetap disimpan untuk audit.

## 10. Metrik Keberhasilan

- ≥ 90% penerima membuka pengumuman penting dalam 24 jam.
- Pengumuman kepegawaian yang sebelumnya lewat grup chat berpindah ke HRIS.
- Waktu membuat pengumuman < 3 menit untuk pengumuman teks sederhana.
- Tidak ada pengumuman salah sasaran (dipantau lewat pratinjau penerima dan log).

## 11. Rencana Bertahap

| Fase | Isi |
|---|---|
| **1 — SuperAdmin** | Buat/terbit/tarik, sasaran semua/bagian/orang, **lampiran PDF**, notifikasi + push, **kartu dashboard**, **wajib baca**, halaman arsip pegawai, catatan baca, statistik |
| **2 — Penyempurnaan** | Jadwal tayang, tombol ingatkan, template, duplikat, **draf otomatis dari catatan rilis** |
| **3 — HR/Personalia** | Pembukaan untuk HR dengan batasan bagian 6 (kirim ke semua **tanpa persetujuan**), batas harian, laporan penggunaan |

## 12. Keputusan dan Pertanyaan Terbuka

### Sudah diputuskan

| Pertanyaan | Keputusan |
|---|---|
| HR mengirim ke semua pengguna | **Langsung, tanpa persetujuan** SuperAdmin |
| Wajib baca atau cukup kartu dashboard | **Keduanya**: ada kartu di dashboard **dan** opsi wajib baca |
| Lampiran | **Perlu sejak fase awal** (PDF) |
| Pengirim | **Ditampilkan** dan **tercatat di Log Aktivitas** |
| Bentuk tampilan pengirim | **Pop up**: kepala jendela wajib baca menampilkan nama unit + nama pembuat + waktu terbit; sama di kartu dashboard dan halaman arsip |
| Wajib baca oleh HR | **Boleh**, tanpa pembatasan tambahan |
| Batas harian HR | **5 pengumuman per hari** |
| Gambar di dalam isi | **Boleh** (diunggah, dibatasi ukuran dan jumlah per pengumuman) |

### Keputusan tambahan

| Pertanyaan | Keputusan |
|---|---|
| Kategori | **Lima kategori disetujui**: Pembaruan Sistem, Pemeliharaan, Kepegawaian, Umum, Mendesak (dapat ditambah kemudian) |
| Lama tampil di arsip pegawai | **3 bulan** sejak terbit; sesudahnya disembunyikan dari pegawai tetapi **tetap disimpan** untuk audit dan tetap terlihat oleh admin |
| Pengumuman versi baru | **Semi-otomatis disetujui**: saat versi dinaikkan, sistem membuat **draf** dari catatan rilis; SuperAdmin memeriksa lalu menerbitkan (masuk fase 2) |
| Pegawai tanpa perangkat push | Cukup lonceng + kartu dashboard + pop up wajib baca; push hanya tambahan (usulan bawaan, belum ada keberatan) |

Tidak ada pertanyaan terbuka yang menghalangi fase 1.

## 13. Risiko

| Risiko | Mitigasi |
|---|---|
| Spam atau pengumuman salah sasaran (HR boleh kirim ke semua tanpa persetujuan) | Pratinjau jumlah/nama penerima, konfirmasi sebelum terbit, batas harian untuk HR, tombol tarik, SuperAdmin dapat menarik pengumuman siapa pun |
| Pengumuman terlewat | Kartu dashboard + push + lonceng, statistik belum baca dan pengingat |
| Penyalahgunaan oleh HR | Batasan kategori/sasaran, pengirim tampil jelas, audit log, akses lewat izin menu |
| Beban kirim massal | Pengiriman bertahap di latar belakang memakai batch push yang sudah ada |
| Konten berbahaya (script) | Penyaringan isi dan tautan |
