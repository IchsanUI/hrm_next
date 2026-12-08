# PRD — Perhitungan KPI dan Self Assessment Bulanan

| | |
|---|---|
| **Modul** | Kinerja Pegawai (KPI) |
| **Status dokumen** | **DRAFT v0.1 — usulan awal untuk dikoreksi**. Belum ada yang diimplementasikan. |
| **Tanggal** | 8 Desember 2026 |
| **Pemangku kepentingan** | Direksi, SDM/Personalia, Kepala Divisi/Bagian, atasan langsung, seluruh pegawai |
| **Terkait** | Menu "Self Assessment" (saat ini masih halaman kosong), modul Absensi, Izin, dan Payroll |

> Semua angka (bobot, skala, ambang predikat, tanggal batas) di dokumen ini adalah
> **usulan referensi** dari praktik umum, bukan kebijakan Bank Gresik. Bagian
> yang perlu keputusan manajemen dikumpulkan di **bagian 12 (Pertanyaan Terbuka)**.

---

## 1. Latar Belakang

HRIS sudah mencatat kehadiran, izin, lembur, dan cuti, tetapi belum memiliki
penilaian kinerja. Menu **Self Assessment** sudah ada di sisi pegawai, namun masih
berisi "Modul sedang disiapkan". Penilaian kinerja saat ini (bila ada) dilakukan di
luar sistem, sehingga sulit dibandingkan antarperiode, tidak terdokumentasi, dan
tidak terhubung dengan data kehadiran yang sebenarnya sudah ada.

## 2. Tujuan

1. Menyediakan **penilaian kinerja bulanan yang terstruktur**, terdiri dari
   penilaian diri (self assessment) pegawai dan penilaian atasan.
2. Menghitung **nilai KPI akhir** secara transparan dengan rumus yang sama untuk
   semua pegawai pada jabatan sejenis.
3. **Mengambil otomatis** indikator yang datanya sudah ada di HRIS (kehadiran,
   keterlambatan) sehingga tidak diisi manual dan tidak bisa dimanipulasi.
4. Menyimpan riwayat nilai per bulan, triwulan, dan tahun sebagai dasar
   pengembangan pegawai, promosi, dan (opsional) insentif.
5. Membuat prosesnya ringan: pegawai mengisi cukup beberapa menit per bulan.

**Bukan tujuan (fase ini):** perhitungan gaji/insentif otomatis dari nilai KPI,
penilaian 360 derajat, integrasi dengan sistem di luar HRIS.

## 3. Pengguna dan Peran

| Peran | Kebutuhan |
|---|---|
| **Pegawai** | Melihat target KPI-nya, mengisi realisasi dan penilaian diri tiap bulan, melihat nilai akhir serta catatan atasan. |
| **Atasan langsung** | Menyetujui target bawahan, mereview self assessment, memberi nilai dan catatan. |
| **Atasan berjenjang (Kadiv/Direksi)** | Melihat rekap unit, melakukan kalibrasi bila ada selisih ekstrem. |
| **SDM / Admin KPI** | Mengelola template indikator, bobot, periode, memantau kepatuhan pengisian, mengunci periode, mengekspor laporan. |
| **Audit** | Menelusuri siapa mengubah nilai apa dan kapan. |

## 4. Kerangka Penilaian

Nilai KPI bulanan terdiri dari **tiga komponen**. Bobot usulan (dapat diatur per
kelompok jabatan):

| Komponen | Isi | Bobot usulan | Sumber data |
|---|---|---:|---|
| **A. Hasil Kerja** | Target kuantitatif/kualitatif sesuai tugas jabatan | 60% | Realisasi diisi pegawai, diverifikasi atasan |
| **B. Perilaku & Kompetensi** | Nilai-nilai kerja (integritas, kerja sama, inisiatif, pelayanan) | 20% | Self assessment + penilaian atasan |
| **C. Disiplin & Kehadiran** | Ketepatan waktu dan kehadiran | 20% | **Otomatis dari data absensi/izin HRIS** |

Total bobot selalu 100%. Bobot dapat berbeda untuk, misalnya, pejabat struktural
(komponen A lebih besar) dan staf pelaksana.

### 4.1 Komponen A — Hasil Kerja

Setiap pegawai memiliki **3–7 indikator** (disarankan maksimal 7 agar fokus).
Tiap indikator memiliki:

- nama dan definisi yang jelas;
- **satuan** (angka, persen, rupiah, hari, atau skala 1–5);
- **target bulanan**;
- **bobot** di dalam komponen A (jumlah bobot indikator = 100%);
- **arah penilaian**: *makin tinggi makin baik* (mis. jumlah nasabah baru) atau
  *makin rendah makin baik* (mis. jumlah kesalahan input, waktu penyelesaian).

Contoh indikator (ilustrasi, harus disesuaikan per bagian):

| Bagian | Indikator | Satuan | Arah |
|---|---|---|---|
| Kredit/Pemasaran | Realisasi penyaluran kredit vs target | Rp / % | Tinggi baik |
| Kredit/Pemasaran | Rasio kredit bermasalah (NPL) bagian sendiri | % | Rendah baik |
| Teller/Pelayanan | Selisih kas (kurang/lebih) | kejadian | Rendah baik |
| Teller/Pelayanan | Kepuasan nasabah / jumlah keluhan | skor / kejadian | Sesuai |
| Akuntansi | Ketepatan waktu laporan bulanan | hari terlambat | Rendah baik |
| EDP/IT | Waktu penyelesaian tiket | jam | Rendah baik |
| SDM | Kelengkapan dan ketepatan administrasi kepegawaian | % | Tinggi baik |
| Semua | Penyelesaian tugas penugasan atasan | % | Tinggi baik |

**Rumus pencapaian per indikator** (dibatasi agar tidak melambung):

- Tinggi baik: `Pencapaian % = Realisasi ÷ Target × 100`
- Rendah baik: `Pencapaian % = Target ÷ Realisasi × 100` (bila realisasi 0 dan
  target 0 → 100%; realisasi 0 pada "rendah baik" dihitung 100% bila memang
  target-nya nol kejadian)
- Dibatasi **maksimum 120%** (batas atas, mencegah satu indikator menutupi yang lain).
- Indikator skala 1–5: `Pencapaian % = Nilai ÷ 5 × 100`.

`Skor A = Σ (Pencapaian % indikator × bobot indikator)`

### 4.2 Komponen B — Perilaku & Kompetensi

Dinilai dengan **skala 1–5** pada 4–6 butir perilaku yang sama untuk semua pegawai
(dengan deskriptor jelas per angka agar tidak subjektif). Usulan butir:

1. **Integritas & kepatuhan** — mematuhi SOP, aturan, dan kode etik.
2. **Pelayanan** — sikap dan ketanggapan kepada nasabah/rekan kerja.
3. **Kerja sama** — membantu tim dan berbagi informasi.
4. **Inisiatif & tanggung jawab** — menyelesaikan tugas tanpa harus diingatkan.
5. **Pengembangan diri** — belajar dan menerapkan hal baru.

Deskriptor skala (contoh untuk setiap butir):

| Nilai | Arti |
|---:|---|
| 5 | Sangat konsisten, menjadi teladan bagi rekan |
| 4 | Konsisten, di atas harapan |
| 3 | Sesuai harapan |
| 2 | Kadang kurang, perlu pembinaan |
| 1 | Sering tidak memenuhi, perlu tindakan |

`Skor B = (Rata-rata nilai butir ÷ 5) × 100`

Nilai B yang dipakai = **gabungan**: `40% self assessment + 60% nilai atasan`
(proporsi dapat diatur). Atasan boleh mengubah nilai pegawai dengan **catatan
wajib** bila selisih lebih dari 1 angka.

### 4.3 Komponen C — Disiplin & Kehadiran (otomatis)

Dihitung sistem dari data yang sudah ada; **tidak diisi dan tidak bisa diubah
pegawai**. Usulan sub-indikator:

| Sub-indikator | Dasar data | Rumus usulan | Bobot dalam C |
|---|---|---|---:|
| Kehadiran | Hari hadir ÷ hari kerja efektif | Persentase kehadiran | 50% |
| Ketepatan waktu masuk | Jumlah hari terlambat | `100 − (hari terlambat × 5)`, minimum 0 | 30% |
| Ketepatan jam pulang | Pulang cepat tanpa izin | `100 − (kejadian × 10)`, minimum 0 | 20% |

Aturan penting:

- **Izin yang disetujui** (cuti, sakit dengan surat, dinas, izin terlambat/pulang
  cepat yang disetujui) **tidak mengurangi nilai**; hari tersebut dikeluarkan dari
  hari kerja efektif.
- Pegawai yang terlambat tetapi memiliki izin terlambat yang disetujui dihitung
  tepat waktu. Aturan keterlambatan mengikuti pengaturan jam kerja yang sudah ada.
- Hari libur nasional dan cuti bersama tidak dihitung.

`Skor C = Σ (skor sub-indikator × bobot sub-indikator)`

### 4.4 Nilai Akhir dan Predikat

```
Nilai KPI Bulanan = (Skor A × 60%) + (Skor B × 20%) + (Skor C × 20%)
```

| Rentang nilai | Predikat | Keterangan |
|---|---|---|
| ≥ 110 | Istimewa | Jauh melampaui target |
| 100 – < 110 | Sangat Baik | Melampaui target |
| 90 – < 100 | Baik | Memenuhi target |
| 75 – < 90 | Cukup | Sebagian target tercapai |
| < 75 | Kurang | Perlu pembinaan |

**Nilai triwulan** = rata-rata tiga nilai bulanan. **Nilai tahunan** = rata-rata
12 bulan (bulan tanpa nilai karena cuti panjang tidak dihitung, lihat bagian 8).

## 5. Alur Self Assessment Bulanan

Siklus berulang tiap bulan. Tanggal adalah **usulan**, dapat diatur Admin KPI.

```
Awal tahun/penugasan        Bulan berjalan          Bulan berikutnya
 ┌──────────────┐    ┌───────────────────┐   ┌─────────────────────────────┐
 │ 1. Penetapan │ →  │ 2. Pegawai bekerja │ → │ 3. Self assessment (tgl 1–5) │
 │ target KPI   │    │ (data absensi masuk│   │ 4. Review atasan   (tgl 6–10) │
 └──────────────┘    │  otomatis)         │   │ 5. Kalibrasi SDM  (tgl 11–13) │
                     └───────────────────┘   │ 6. Finalisasi & kunci (tgl 14)│
                                              └─────────────────────────────┘
```

### 5.1 Penetapan target (awal tahun atau saat jabatan berubah)

1. SDM menyiapkan **template indikator** per jabatan/bagian.
2. Atasan langsung menyesuaikan target tiap bawahan (angka target bulanan).
3. Pegawai melihat dan **menyatakan setuju** (atau mengajukan keberatan beserta
   alasan). Keberatan diputuskan atasan berjenjang.
4. Target berstatus **Disetujui** sebelum bulan pertama berjalan. Perubahan target
   di tengah tahun memerlukan alasan dan persetujuan atasan berjenjang, tercatat
   di riwayat.

### 5.2 Self assessment (tanggal 1–5 bulan berikutnya)

Pegawai membuka menu **Self Assessment** dan melihat form bulan tersebut:

1. **Realisasi indikator hasil kerja** — isi angka realisasi tiap indikator dan
   lampirkan bukti singkat (keterangan teks; lampiran opsional bila indikator
   mensyaratkan). Sistem langsung menampilkan persentase pencapaian.
2. **Penilaian perilaku** — pilih nilai 1–5 untuk tiap butir. Untuk nilai **5**
   dan **1–2** wajib menulis alasan singkat (supaya tidak asal memberi nilai).
3. **Kehadiran** — ditampilkan **otomatis** (hanya baca) beserta rinciannya
   (hari hadir, terlambat, izin) agar pegawai tahu nilainya.
4. **Catatan pegawai** — pencapaian utama, kendala, dan kebutuhan dukungan
   (maksimal beberapa kalimat).
5. **Simpan draf** kapan saja; **Kirim** untuk dikunci ke atasan. Setelah dikirim,
   pegawai tidak dapat mengubah kecuali atasan mengembalikan untuk diperbaiki.

Pengingat otomatis (notifikasi di aplikasi): tanggal 1 (form dibuka), tanggal 4
(belum diisi), tanggal 6 (terlambat; atasan juga diberi tahu).

### 5.3 Review atasan (tanggal 6–10)

1. Atasan melihat antrean bawahan beserta status (Belum diisi / Dikirim / Dinilai).
2. Untuk tiap pegawai: melihat realisasi dan nilai diri, lalu **menyetujui atau
   mengoreksi** realisasi (dengan alasan bila diubah) dan memberi nilai perilaku.
3. Mengisi **umpan balik** (kekuatan, hal yang perlu ditingkatkan, tindak lanjut).
4. Menyimpan hasil; nilai akhir langsung terhitung dan terlihat atasan.
5. Bila pegawai tidak mengisi self assessment: atasan tetap dapat menilai, dan
   nilai diri dicatat "tidak diisi". (Lihat pertanyaan terbuka tentang sanksi
   nilai.)

### 5.4 Kalibrasi dan finalisasi (tanggal 11–14)

- SDM dan atasan berjenjang melihat **sebaran nilai per unit**. Penyimpangan
  ekstrem (mis. seluruh bawahan satu atasan mendapat nilai tertinggi) ditandai
  untuk dibahas.
- Kalibrasi dapat mengubah nilai dengan alasan tertulis.
- Setelah **dikunci**, nilai tidak dapat diubah tanpa Admin KPI membuka kembali
  (tercatat dalam audit).
- Pegawai menerima notifikasi dan dapat melihat **nilai akhir, predikat, dan
  umpan balik**. Pegawai dapat mengajukan **sanggahan** dalam 3 hari kerja; hasil
  sanggahan diputuskan atasan berjenjang.

### 5.5 Status bulanan

`Belum dibuka → Terbuka (menunggu pegawai) → Dikirim → Dinilai atasan →
Dikalibrasi → Final (terkunci)`. Status khusus: `Dikembalikan` (ke pegawai),
`Disanggah`, `Tidak dinilai` (lihat bagian 8).

## 6. Kebutuhan Fungsional

### 6.1 Sisi Pegawai
- Melihat daftar target dan bobot KPI sendiri.
- Mengisi, menyimpan draf, dan mengirim self assessment bulanan.
- Melihat nilai kehadiran otomatis dengan rincian.
- Melihat riwayat nilai per bulan/triwulan/tahun, grafik tren, dan umpan balik.
- Mengajukan keberatan target dan sanggahan nilai.

### 6.2 Sisi Atasan
- Antrean review bawahan dengan filter status.
- Form penilaian dengan perbandingan "nilai diri vs nilai atasan".
- Persetujuan target bawahan.
- Rekap tim: rata-rata, sebaran predikat, pegawai yang belum mengisi.

### 6.3 Sisi Admin KPI / SDM
- Mengelola **template indikator** per jabatan/bagian, bobot komponen A/B/C,
  butir perilaku, aturan komponen C, dan tabel predikat.
- Mengelola **periode** (buka, tutup, perpanjang batas, buka kembali).
- Memantau kepatuhan pengisian (siapa belum mengisi/menilai).
- Kalibrasi, penguncian, dan **ekspor** (Excel/PDF) per unit dan per periode.
- Laporan individual (PDF) untuk arsip/dokumen kepegawaian.

### 6.4 Sistem
- Perhitungan komponen C otomatis dari tabel absensi dan izin.
- Notifikasi pengingat dan perubahan status.
- **Versi aturan**: nilai bulan yang sudah final tidak berubah walau bobot/template
  diubah kemudian (menyimpan salinan aturan saat finalisasi).
- Jejak audit seluruh perubahan nilai, target, dan status.

## 7. Model Data (usulan, tingkat tinggi)

| Entitas | Isi utama |
|---|---|
| `KpiTemplate` | Jabatan/bagian, bobot A/B/C, status aktif |
| `KpiIndicator` | Template, nama, satuan, arah, bobot, tipe (kuantitatif/skala) |
| `KpiTarget` | Pegawai, indikator, tahun, target bulanan, status persetujuan |
| `KpiPeriod` | Bulan/tahun, tanggal buka–tutup tiap tahap, status periode |
| `KpiAssessment` | Pegawai, periode, status, skor A/B/C, nilai akhir, predikat, salinan aturan (snapshot) |
| `KpiIndicatorResult` | Assessment, indikator, target, realisasi, pencapaian, koreksi atasan, bukti |
| `KpiBehaviorScore` | Assessment, butir, nilai diri, nilai atasan, alasan |
| `KpiFeedback` | Catatan pegawai, umpan balik atasan, sanggahan |
| `KpiAuditLog` | Siapa, apa, sebelum/sesudah, waktu |

## 8. Aturan Khusus dan Kasus Tepi

| Kasus | Perlakuan usulan |
|---|---|
| Pegawai baru masuk tengah bulan | Dinilai mulai bulan penuh pertama; bulan masuk = "Tidak dinilai" |
| Cuti panjang (melahirkan, cuti besar, sakit panjang) ≥ separuh hari kerja bulan itu | Bulan "Tidak dinilai", dikeluarkan dari rata-rata triwulan/tahun |
| Mutasi/promosi di tengah bulan | Memakai template jabatan yang berlaku paling lama pada bulan itu; atasan baru menilai |
| Atasan langsung berhenti/kosong | Dinilai atasan berjenjang |
| Pegawai tidak mengisi self assessment | Dinilai atasan; komponen B memakai 100% nilai atasan; dicatat sebagai pelanggaran pengisian |
| Atasan terlambat menilai | Eskalasi ke atasan berjenjang dan SDM, nilai tetap diproses |
| Realisasi indikator tidak tersedia bulan itu (mis. tidak ada transaksi) | Indikator dapat ditandai "Tidak berlaku bulan ini"; bobotnya dibagi ulang ke indikator lain |
| Data absensi salah/mesin rusak | Koreksi melalui mekanisme izin/pernyataan tidak absen yang sudah ada; komponen C dihitung ulang |

## 9. Kebutuhan Nonfungsional

- **Kerahasiaan:** nilai individu hanya dapat dilihat pegawai bersangkutan, atasan
  dalam garis jabatannya, SDM, dan Direksi. Pegawai tidak melihat nilai rekan.
- **Integritas:** nilai final terkunci dan tercatat audit (sejalan dengan
  kebutuhan audit OJK/PADK yang sudah dipakai pada modul lain).
- **Kinerja:** halaman form dan rekap tim terbuka < 2 detik untuk unit sampai
  ratusan pegawai.
- **Perangkat:** tampil baik di HP (pegawai sering mengisi dari ponsel).
- **Ketersediaan pengaturan:** tanggal batas dan bobot dapat diubah Admin tanpa
  perubahan kode.

## 10. Metrik Keberhasilan

- ≥ 95% self assessment terkirim sebelum batas waktu setelah 3 bulan berjalan.
- ≥ 95% penilaian atasan selesai sebelum kalibrasi.
- Rata-rata waktu pengisian pegawai < 10 menit per bulan.
- Penurunan penilaian yang dilakukan di luar sistem (Excel/kertas) menjadi nol.
- Jumlah sanggahan nilai per periode (indikator kejelasan aturan; target
  menurun tiap bulan).

## 11. Rencana Bertahap

| Fase | Isi | Hasil |
|---|---|---|
| **1 — Fondasi** | Template indikator, penetapan target, periode, Komponen C otomatis | Nilai kehadiran otomatis terlihat |
| **2 — Self assessment** | Form pegawai, review atasan, perhitungan nilai akhir, notifikasi | Siklus bulanan berjalan |
| **3 — Kalibrasi & laporan** | Kalibrasi, penguncian, sanggahan, ekspor, rekap tim/Direksi | Siap dipakai resmi |
| **4 — Lanjutan** | Tren triwulan/tahunan, integrasi insentif/payroll, 360 derajat | Opsional |

Disarankan **uji coba satu bagian** (mis. EDP/IT atau Personalia) selama 2–3 bulan
sebelum diberlakukan ke seluruh bank.

## 12. Pertanyaan Terbuka (butuh koreksi/keputusan Anda)

1. **Kebijakan resmi:** apakah Bank Gresik sudah punya pedoman/SK penilaian kinerja
   (bobot, skala, predikat)? Bila ada, dokumen ini disesuaikan dengan itu.
2. **Bobot A/B/C** (60/20/20) dan **bobot self vs atasan** (40/60) — sesuai atau
   diubah? Apakah beda untuk pejabat struktural dan staf?
3. **Penilaian bulanan atau triwulanan?** Bulanan memberi data lebih halus tetapi
   lebih berat bagi atasan.
4. **Siapa penentu indikator hasil kerja** tiap jabatan — SDM, kepala divisi, atau
   Direksi? Apakah sudah ada daftar indikator per bagian?
5. **Rumus keterlambatan/kehadiran** (pengurang 5 dan 10 poin) — perlu diselaraskan
   dengan aturan disiplin/tunjangan kehadiran yang sudah ada.
6. **Dampak nilai KPI:** hanya informasi pengembangan, atau dikaitkan dengan
   tunjangan/insentif, promosi, dan kontrak? Menentukan seberapa ketat kontrolnya.
7. **Sanksi tidak mengisi self assessment:** hanya dicatat, atau mengurangi nilai?
8. **Direksi dan pejabat tertinggi:** apakah ikut dinilai dengan KPI yang sama atau
   mekanisme terpisah (mis. oleh Dewan Pengawas)?
9. **Cap 120%** untuk pencapaian: sesuai atau perlu lebih longgar/ketat?
10. **Tanggal siklus** (1–5, 6–10, 11–13, 14) cocok dengan kalender kerja dan
    penutupan buku bulanan?
11. Apakah **lampiran bukti** wajib untuk indikator tertentu (mis. laporan, foto
    dokumen)?

## 13. Risiko

| Risiko | Mitigasi |
|---|---|
| Penilaian diri cenderung terlalu tinggi | Wajib alasan untuk nilai ekstrem, perbandingan dengan nilai atasan, kalibrasi |
| Atasan menilai seragam/mendekati sama | Tampilan sebaran per unit, kalibrasi SDM |
| Indikator tidak terukur jelas | Template dengan definisi, satuan, dan arah baku; review SDM |
| Beban administrasi bulanan | Isian singkat, komponen C otomatis, pengingat, uji coba bertahap |
| Resistensi pegawai | Sosialisasi, masa uji coba tanpa dampak insentif, jalur sanggahan |
