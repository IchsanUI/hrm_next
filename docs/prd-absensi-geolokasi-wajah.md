# PRD — Absensi Geolokasi & Pengenalan Wajah

| | |
|---|---|
| **Modul** | Absensi |
| **Status dokumen** | v0.1 — draf, menunggu keputusan bagian 12 |
| **Tanggal** | 30 Desember 2026 |
| **Pengguna fitur** | Pegawai yang ditetapkan wajib/boleh absen lewat HRIS |
| **Pengelola** | HR Admin, SuperAdmin |
| **Terdampak** | Data Absensi, Laporan Absensi, Payroll (potongan keterlambatan), Approval Center |

---

## 1. Latar Belakang

Saat ini seluruh absensi berasal dari **mesin fingerprint** di tiap kantor
(Pusat, cabang, kantor kas). Data diambil HRIS lewat sinkronisasi ke
`AttendanceLog`, lalu dipakai untuk laporan dan payroll.

Pola ini punya beberapa kelemahan untuk sebagian pegawai:

- **Pegawai lapangan** (AO/marketing, penagihan, survei agunan) sering mulai
  atau selesai kerja di lokasi nasabah. Mereka harus mengajukan *Izin Absen
  Diluar Kantor* hampir setiap hari.
- **Kantor tanpa mesin** atau saat mesin rusak, pegawai harus mengajukan
  *Surat Pernyataan Tidak Absen*.
- **Penitipan absen** (jari dititipkan / kartu dipinjam) sulit dibuktikan.

Fitur ini menambahkan cara absen kedua: **absen dari HP lewat HRIS**, dengan
dua bukti sekaligus:

1. **Geolokasi**: pegawai berada di dalam radius lokasi kerja.
2. **Pengenalan wajah**: yang absen benar-benar pegawai tersebut.

Fitur ini juga dilengkapi **pendeteksi lokasi palsu (Fake GPS)** dan
**pendeteksi wajah palsu (foto, video, layar, topeng)**.

Kelebihan utamanya: fitur ini **tidak berlaku untuk semua pegawai**.
HR menentukan **siapa saja** yang boleh atau wajib memakainya, per bagian,
jabatan, lokasi kerja, atau per orang. Mesin fingerprint tetap menjadi cara
utama untuk pegawai lain.

## 2. Tujuan

1. Pegawai yang ditetapkan dapat **absen masuk dan pulang dari HP** tanpa
   mesin fingerprint.
2. Absen hanya sah jika pegawai **berada di dalam geofence** lokasi yang
   diizinkan untuknya.
3. Absen hanya sah jika **wajah cocok** dengan wajah terdaftar pegawai dan
   **lolos uji keaslian (liveness)**.
4. Percobaan **Fake GPS** dan **wajah palsu** terdeteksi, ditolak atau
   ditandai, dan tercatat untuk ditinjau HR.
5. HR dapat **mengaktifkan fitur per bagian, jabatan, lokasi kerja, atau
   pegawai tertentu**, termasuk pengecualian.
6. Hasil absen masuk ke **alur data yang sama** dengan absen fingerprint,
   sehingga laporan, catatan terlambat/pulang cepat, dan payroll tidak perlu
   diubah logikanya.
7. Data biometrik **disimpan di server sendiri (on-premise)**, tidak dikirim
   ke layanan pihak ketiga, dan memenuhi **UU No. 27/2022 tentang
   Pelindungan Data Pribadi (UU PDP)**.

### Di luar cakupan

- Mengganti mesin fingerprint. Mesin tetap berjalan seperti sekarang.
- Pelacakan lokasi terus-menerus (*live tracking*) selama jam kerja. Lokasi
  hanya diambil **saat menekan tombol absen**.
- Aplikasi native iOS. Tahap awal berupa web/PWA; Android native dibahas di
  bagian 12.
- Absen lembur (OT-In/OT-Out) lewat HP. Lembur tetap lewat pengajuan lembur.
- Pengenalan wajah untuk keperluan lain (login, akses pintu, dsb.).

## 3. Istilah

| Istilah | Arti |
|---|---|
| **Absen Mobile** | Absen lewat HRIS di HP, gabungan geolokasi + wajah. |
| **Geofence** | Lingkaran di sekitar titik koordinat lokasi kerja. Radius diatur per lokasi (sudah ada: `WorkLocation.geofenceRadius`). |
| **Lokasi Absen Diizinkan** | Daftar lokasi tempat pegawai boleh absen mobile. Bawaannya lokasi kerja pegawai itu sendiri, bisa ditambah. |
| **Pendaftaran Wajah (Enrollment)** | Proses merekam wajah acuan pegawai, diverifikasi HR sebelum aktif. |
| **Template Wajah** | Representasi angka (*embedding*) dari wajah. Disimpan **terenkripsi**, bukan sebagai foto mentah. |
| **Liveness** | Uji bahwa wajah di depan kamera adalah orang sungguhan, bukan foto, video, layar, atau topeng. |
| **Skor Kecocokan** | Seberapa mirip wajah saat absen dengan template, 0–100. |
| **Skor Risiko** | Gabungan sinyal kecurangan (GPS dan wajah). Menentukan absen diterima, ditandai, atau ditolak. |
| **Kebijakan Absen** | Aturan yang menentukan cara absen seorang pegawai (lihat bagian 5). |

## 4. Pengguna & Peran

| Peran | Yang bisa dilakukan |
|---|---|
| **Pegawai** | Mendaftarkan wajah, absen masuk/pulang, melihat riwayat absen mobile-nya sendiri. |
| **Atasan Langsung** | Melihat absen mobile bawahannya yang **ditandai**, termasuk foto saat absen. |
| **HR Admin** | Mengatur kebijakan absen, menyetujui pendaftaran wajah, meninjau absen yang ditandai, reset wajah pegawai. |
| **SuperAdmin** | Semua hal di atas, ditambah ambang batas teknis (skor, akurasi GPS) dan saklar utama fitur. |

## 5. Kebijakan Absen per Pegawai (fitur pembeda)

### 5.1 Mode absen

Setiap pegawai punya **satu mode absen** yang berlaku:

| Mode | Arti |
|---|---|
| **Fingerprint saja** | Bawaan semua pegawai. Menu Absen Mobile tidak tampil. |
| **Mobile saja** | Pegawai wajib absen lewat HP. Data fingerprint tetap disimpan tetapi tidak dipakai sebagai absen utama. |
| **Fingerprint atau Mobile** | Pegawai boleh memilih. Jika keduanya ada di hari yang sama, dipakai **tap masuk paling awal** dan **tap pulang paling akhir**, sama seperti aturan sekarang. |

Komponen verifikasi juga bisa diatur per kebijakan:

- **Geolokasi**: wajib / tidak.
- **Wajah**: wajib / tidak.
- **Foto bukti**: simpan / tidak simpan foto selfie saat absen.

> Contoh: AO lapangan = *Fingerprint atau Mobile*, wajib GPS + wajah, dan
> boleh absen di semua kantor + radius 30 km dari Kantor Cabang X.

### 5.2 Siapa yang terkena (target)

HR membuat **Kebijakan Absen** dan memasang target. Satu kebijakan bisa
menargetkan kombinasi:

- **Bagian (Department)**: contoh Bagian Pemasaran.
- **Jabatan (Position)**: contoh Account Officer.
- **Lokasi Kerja (WorkLocation)**: contoh Kantor Kas Menganti.
- **Pegawai tertentu**: dipilih satu per satu.
- **Pengecualian**: pegawai yang dikeluarkan dari kebijakan walau masuk
  target di atas.

### 5.3 Urutan prioritas

Jika seorang pegawai cocok dengan lebih dari satu kebijakan, yang dipakai
adalah yang **paling spesifik**:

1. Pengecualian (kembali ke *Fingerprint saja*)
2. Pegawai tertentu
3. Jabatan
4. Bagian
5. Lokasi kerja
6. Bawaan (*Fingerprint saja*)

Jika ada dua kebijakan dengan tingkat yang sama, dipakai yang **prioritasnya
lebih tinggi** (angka urut yang diatur HR).

### 5.4 Masa berlaku

Kebijakan bisa diberi **tanggal mulai** dan **tanggal selesai** (opsional).
Contoh: mesin fingerprint Kantor Kas Bungah rusak, sehingga seluruh pegawai
lokasi itu wajib absen mobile mulai 2–16 Januari. Setelah tanggal selesai,
pegawai otomatis kembali ke mode sebelumnya.

### 5.5 Pratinjau

Di halaman kebijakan tersedia tombol **"Lihat pegawai terdampak"** berisi
daftar pegawai beserta mode akhir yang berlaku dan **kebijakan mana yang
menang**, sehingga HR tidak salah sasaran. Di halaman detail pegawai juga
tampil "Mode absen: … (dari kebijakan X)".

### 5.6 Lokasi absen diizinkan

Per kebijakan, HR memilih:

- **Lokasi kerja pegawai sendiri** (bawaan),
- **Semua lokasi kantor**,
- **Lokasi tertentu** (pilih dari daftar WorkLocation), dan/atau
- **Titik tambahan** (koordinat + radius bebas, misalnya area pasar binaan).

## 6. Alur Pengguna

### 6.1 Pendaftaran wajah (sekali)

1. Pegawai yang terkena kebijakan dengan wajib wajah melihat banner
   *"Daftarkan wajah Anda untuk mulai absen mobile"*.
2. Pegawai membuka kamera depan dan mengikuti panduan: wajah lurus, menoleh
   sedikit ke kiri, ke kanan, lalu berkedip. Diambil 3–5 sampel.
3. Sistem mengecek kualitas: wajah tunggal, cukup terang, tidak buram, tidak
   memakai masker/kacamata hitam, dan **lolos liveness**.
4. Sistem membandingkan dengan **foto profil pegawai** di HRIS sebagai
   pengecekan awal. Skor rendah tidak menolak, tetapi diberi tanda.
5. Status menjadi **Menunggu Verifikasi HR**. HR melihat sampel
   berdampingan dengan foto profil, lalu **Setujui** atau **Tolak (dengan
   alasan)**.
6. Setelah disetujui, pegawai bisa absen mobile. Pegawai mendapat notifikasi.

Pendaftaran ulang hanya bisa dilakukan jika **HR mereset** wajah pegawai
(misalnya karena perubahan penampilan signifikan), dan prosesnya tercatat di
log aktivitas.

### 6.2 Absen masuk / pulang

1. Pegawai membuka menu **Absensi → Absen Mobile**. Tampil jam server,
   shift hari ini, status (belum masuk / sudah masuk 07.52 / sudah pulang).
2. Tekan **Absen Masuk** (atau **Absen Pulang**).
3. **Langkah lokasi**: HP meminta izin lokasi, sistem mengambil koordinat
   dengan akurasi tinggi. Ditampilkan peta kecil + "Anda berada 35 m dari
   Kantor Pusat (dalam radius)". Jika di luar radius, tombol lanjut nonaktif
   dan tampil jarak ke lokasi terdekat yang diizinkan.
4. **Langkah wajah**: kamera depan terbuka, pegawai mengikuti **tantangan
   acak** (misalnya "kedipkan mata" lalu "tolehkan kepala ke kiri").
5. Sistem memverifikasi di server: liveness, kecocokan wajah, dan pengecekan
   anti fake GPS.
6. Hasilnya salah satu dari:
   - **Berhasil**: "Absen masuk tercatat 07.52, Kantor Pusat."
   - **Berhasil, ditinjau**: absen tercatat tetapi ditandai untuk ditinjau
     HR (skor risiko sedang).
   - **Ditolak**: dengan alasan yang jelas tetapi tidak membocorkan cara
     kerja deteksi (contoh: "Wajah tidak dapat diverifikasi, coba di tempat
     yang lebih terang" atau "Lokasi tidak dapat dipastikan"). Pegawai boleh
     mencoba ulang hingga batas tertentu (bawaan 3× per 10 menit).
7. Jika gagal terus (HP rusak, kamera bermasalah), pegawai tetap bisa memakai
   jalur yang sudah ada: **Surat Pernyataan Tidak Absen**.

### 6.3 Peninjauan oleh HR

Menu admin **Absensi → Tinjau Absen Mobile** berisi absen dengan status
*Ditandai* dan *Ditolak*, menampilkan:

- foto saat absen, berdampingan dengan foto terdaftar,
- peta titik absen dan geofence,
- skor kecocokan, hasil liveness, dan **daftar sinyal risiko** yang memicu,
- riwayat perangkat (HP yang dipakai).

Aksi HR:

- **Sahkan**: absen dianggap valid.
- **Batalkan**: absen tidak dihitung. Pegawai mendapat notifikasi dengan
  alasan.
- **Tandai kecurangan**: tercatat pada riwayat pegawai sebagai bahan
  pembinaan/sanksi sesuai peraturan perusahaan. Tidak ada sanksi otomatis.

Absen yang *Ditandai* **tetap dihitung** sampai HR membatalkannya, supaya
pegawai yang jujur tidak dirugikan karena sinyal palsu.

## 7. Anti Fake GPS

### 7.1 Batasan yang perlu dipahami

Di **browser/PWA**, HRIS **tidak bisa** membaca langsung apakah HP memakai
aplikasi Fake GPS atau *mock location*. Itu hanya bisa dilakukan oleh
**aplikasi Android native** (flag `isMock` / `isFromMockProvider`), deteksi
root/emulator, dan Play Integrity API.

Karena itu deteksi dibuat **berlapis**. Di web dipakai heuristik dari
server, sedangkan bila nanti ada aplikasi Android (bagian 12), ditambah
deteksi langsung dari perangkat.

### 7.2 Sinyal yang diperiksa

| # | Sinyal | Contoh indikasi | Web | Android |
|---|---|---|:-:|:-:|
| G1 | **Mock location flag** | Sistem operasi melaporkan lokasi berasal dari aplikasi tiruan | – | ✔ |
| G2 | **Root / emulator / integritas perangkat** | Perangkat di-root, emulator, aplikasi dimodifikasi | – | ✔ |
| G3 | **Akurasi tidak wajar** | Akurasi tepat 0 m / 1 m konstan, atau terlalu buruk (> 100 m, bisa diatur) | ✔ | ✔ |
| G4 | **Koordinat terlalu sempurna** | Koordinat sama persis hingga 6 desimal dengan absen sebelumnya, atau tepat di titik pusat kantor | ✔ | ✔ |
| G5 | **Perpindahan mustahil (*teleport*)** | Absen dari Gresik lalu 10 menit kemudian dari Surabaya Timur | ✔ | ✔ |
| G6 | **Data lokasi basi** | Timestamp lokasi jauh berbeda dengan waktu server | ✔ | ✔ |
| G7 | **Lokasi IP tidak masuk akal** | IP publik berasal dari luar negeri / VPN / pusat data | ✔ | ✔ |
| G8 | **Zona waktu perangkat** | Zona waktu HP bukan Asia/Jakarta, atau jam HP selisih jauh dari server | ✔ | ✔ |
| G9 | **Sampel berulang tidak bergerak** | Diambil 3 sampel lokasi dalam ±5 detik. HP asli selalu sedikit berfluktuasi, sedangkan lokasi palsu sering identik | ✔ | ✔ |
| G10 | **Wi-Fi kantor (opsional)** | Absen terhubung ke IP publik kantor (jika kantor punya IP tetap) menambah keyakinan | ✔ | ✔ |

### 7.3 Aturan keputusan

- Setiap sinyal punya **bobot**. Total menjadi **Skor Risiko GPS**.
- **G1 atau G2 terdeteksi** membuat absen **ditolak otomatis**.
- Skor di atas ambang *tinggi* membuat absen **ditolak**, skor di atas
  ambang *sedang* membuat absen **diterima tetapi ditandai**.
- Ambang dan bobot diatur SuperAdmin. Nilai bawaan dibuat **longgar** dulu
  (lebih banyak *ditandai* daripada *ditolak*) selama masa uji coba.
- Koordinat absen **selalu dihitung ulang di server** (jarak ke geofence),
  bukan mempercayai hasil hitungan di HP.

## 8. Anti Wajah Palsu (Liveness / Anti-Spoofing)

### 8.1 Serangan yang ditangkal

- Foto cetak atau foto di layar HP lain.
- Video rekaman wajah yang diputar.
- Topeng / foto yang dilubangi matanya.
- **Kamera virtual** atau suntikan video (misalnya OBS di emulator).
- Pegawai lain yang mirip (dicegah lewat ambang skor kecocokan).

### 8.2 Lapisan pemeriksaan

| # | Lapisan | Cara kerja |
|---|---|---|
| F1 | **Tantangan aktif acak** | Pegawai diminta 2 gerakan acak dari: kedip, tolehkan kiri/kanan, angguk, senyum. Urutannya acak setiap absen sehingga video rekaman tidak cocok. |
| F2 | **Liveness pasif** | Model anti-spoofing di server menilai tekstur kulit, pantulan layar, pola moiré, tepi kertas, kedalaman. |
| F3 | **Rekaman pendek, bukan satu foto** | Dikirim beberapa frame selama tantangan berlangsung, sehingga server bisa memastikan gerakan benar-benar terjadi. |
| F4 | **Kecocokan wajah** | Embedding wajah absen dibandingkan dengan template terdaftar. Di bawah ambang ditolak. |
| F5 | **Satu wajah, wajah pegawai yang login** | Lebih dari satu wajah di frame ditolak. Jika wajah cocok dengan **pegawai lain** yang terdaftar, absen ditandai sebagai **kemungkinan titip absen**. |
| F6 | **Token sekali pakai** | Server memberi token + daftar tantangan sebelum kamera dibuka. Hasil harus dikirim dalam ±60 detik, sehingga kiriman ulang (*replay*) ditolak. |
| F7 | **Deteksi kamera virtual (terbatas)** | Nama perangkat kamera mencurigakan (mis. "OBS Virtual Camera"), resolusi/frame rate tidak wajar. Di Android native bisa dicek lebih kuat. |

### 8.3 Aturan keputusan

- Liveness gagal: **ditolak**.
- Skor kecocokan di bawah ambang tolak (bawaan 60): **ditolak**.
- Skor di antara ambang tolak dan ambang aman (bawaan 60–75): **diterima,
  ditandai**.
- Cocok dengan pegawai lain: **ditandai** dan atasan + HR diberi notifikasi.
- Skor wajah dan skor GPS digabung menjadi **Skor Risiko** akhir untuk
  keputusan bagian 6.2 langkah 6.

### 8.4 Tempat pemrosesan

- **Deteksi wajah dan panduan posisi** berjalan di HP (di browser), supaya
  cepat dan hemat kuota. Ini hanya untuk UX, **tidak dipercaya sebagai
  keputusan**.
- **Liveness, kecocokan wajah, dan keputusan akhir** dilakukan di **server
  sendiri**, berupa layanan pengenalan wajah open-source yang berjalan
  sebagai container Docker terpisah di server HRIS. Tidak ada data wajah
  yang dikirim ke layanan cloud pihak ketiga.

## 9. Integrasi dengan Data Absensi yang Ada

- Absen mobile yang sah ditulis ke **`AttendanceLog`** seperti data mesin:
  - `userPin` = `Employee.pinAttendance` pegawai,
  - `location` = nama lokasi geofence yang cocok (mis. "Pusat"),
  - `verifyType` = `"Wajah+GPS"` / `"GPS"` / `"Wajah"`,
  - `logType` = `Check-In` / `Check-Out`,
  - `note` dihitung dengan logika yang sama (Terlambat / Pulang Cepat).
- Dengan begitu **Data Absensi, Export Data Mentah, laporan, dan payroll**
  langsung ikut tanpa perubahan logika. Kolom *Verifikasi* di export akan
  menampilkan "Wajah+GPS".
- Detail tambahan (koordinat, akurasi, skor, sinyal risiko, foto, perangkat)
  disimpan di tabel terpisah **`MobileAttendance`** yang terhubung ke baris
  `AttendanceLog`.
- Absen yang **dibatalkan HR** dihapus dari `AttendanceLog`, tetapi catatan
  di `MobileAttendance` tetap ada (status *Dibatalkan*) untuk audit.
- Pegawai yang absen mobile **di luar kantor dalam lokasi diizinkan** tidak
  perlu lagi mengajukan *Izin Absen Diluar Kantor* untuk hari itu.

## 10. Privasi, Keamanan & Kepatuhan

Data wajah termasuk **data pribadi yang bersifat spesifik (biometrik)**
menurut UU PDP, sehingga perlu perlakuan khusus:

1. **Persetujuan eksplisit**: sebelum pendaftaran wajah, pegawai membaca dan
   menyetujui pernyataan penggunaan data biometrik. Persetujuan dicatat
   (waktu, versi teks). Tanpa persetujuan, pegawai tetap pada mode
   fingerprint.
2. **Minimalisasi**: yang disimpan permanen adalah **template wajah
   terenkripsi**. Sampel foto pendaftaran disimpan hanya sampai disetujui HR,
   lalu dihapus (atau disimpan 1 foto acuan, lihat bagian 12).
3. **Retensi foto absen**: foto bukti absen disimpan **90 hari** (bisa
   diatur), lalu dihapus otomatis oleh penjadwal. Foto pada absen yang
   *ditandai kecurangan* disimpan sampai kasus selesai.
4. **Enkripsi**: template dan foto disimpan terenkripsi (kunci di
   environment server, bukan di database).
5. **Akses terbatas**: foto absen hanya bisa dilihat HR, SuperAdmin, dan
   atasan langsung (hanya untuk absen yang ditandai). Setiap kali foto dibuka
   tercatat di log aktivitas.
6. **Hak pegawai**: pegawai bisa melihat riwayat absen mobile miliknya.
   Saat pegawai keluar/nonaktif, template wajah **dihapus otomatis**.
7. **Lokasi**: koordinat hanya diambil **saat absen**, tidak ada pelacakan
   di latar belakang.
8. Disarankan menyusun **DPIA** (Penilaian Dampak Pelindungan Data Pribadi)
   bersama bagian Kepatuhan sebelum fitur dirilis.

## 11. Pengaturan (Admin)

Menu baru di **Pengaturan → Absen Mobile**:

**Umum (SuperAdmin)**
- Saklar utama fitur (aktif / nonaktif total).
- Tahap uji coba: hanya *menandai*, tidak pernah *menolak* otomatis.
- Batas percobaan gagal per jangka waktu.
- Jendela waktu absen (mis. absen masuk hanya bisa 2 jam sebelum s.d. 4 jam
  setelah jam masuk shift).

**Geolokasi**
- Akurasi GPS minimum yang diterima (bawaan 100 m).
- Bobot sinyal G1–G10 dan ambang risiko sedang/tinggi.
- Daftar IP publik kantor (opsional, untuk G10).

**Wajah**
- Ambang skor tolak dan skor aman.
- Jumlah tantangan liveness (1–3).
- Simpan foto bukti: ya/tidak, dan lama retensi.

**Kebijakan Absen (HR Admin)**
- Daftar kebijakan: nama, mode, komponen wajib, target, pengecualian,
  lokasi diizinkan, masa berlaku, prioritas, status aktif.
- Pratinjau pegawai terdampak.

**Pendaftaran Wajah (HR Admin)**
- Antrian *Menunggu Verifikasi*, daftar pegawai terdaftar / belum terdaftar,
  tombol reset per pegawai.

Semua perubahan pengaturan dan kebijakan dicatat di **log aktivitas**.

## 12. Keputusan yang Perlu Diambil

| # | Pertanyaan | Pilihan | Saran |
|---|---|---|---|
| 1 | Platform tahap awal | (a) Web/PWA saja, (b) PWA + aplikasi Android (WebView/Capacitor) | **(a) dulu** untuk uji coba, lalu (b) jika Fake GPS jadi masalah nyata, karena deteksi G1/G2 hanya bisa di Android. |
| 2 | Mesin pengenalan wajah | (a) Layanan open-source di Docker sendiri, (b) API cloud (Azure/AWS) | **(a)**: data biometrik tetap di server bank, sesuai UU PDP dan kebijakan TI perbankan. |
| 3 | Siapa target uji coba pertama | Satu bagian / satu cabang | Misalnya **Bagian Pemasaran (AO)**, 1 bulan. |
| 4 | Simpan foto acuan pendaftaran? | Ya (1 foto) / Tidak (template saja) | **Ya, 1 foto**, terenkripsi, untuk bukti saat sengketa. |
| 5 | Tindakan saat absen ditandai | Tetap dihitung / ditahan sampai ditinjau | **Tetap dihitung** sampai dibatalkan HR. |
| 6 | Absen mobile wajib untuk Shift Outsourcing? | Ya / Tidak / Ikut kebijakan | Ikut kebijakan per jabatan. |
| 7 | Siapa yang meninjau | HR saja / HR + atasan langsung | HR memutuskan, atasan hanya melihat. |
| 8 | Sanksi kecurangan | Otomatis / manual | **Manual**, mengacu peraturan perusahaan. |

## 13. Kebutuhan Non-Fungsional

- **Waktu proses** absen (lokasi + wajah + verifikasi server) di bawah
  **5 detik** pada jaringan 4G normal.
- **Ukuran kiriman** per absen di bawah 1 MB (frame dikompres).
- Didukung di **Chrome Android 10+** dan **Safari iOS 15+** (HTTPS wajib,
  karena kamera dan lokasi tidak bisa diakses tanpa HTTPS).
- Waktu acuan **selalu jam server** (Asia/Jakarta), bukan jam HP.
- Layanan wajah turun: absen mobile menampilkan pesan gangguan dan pegawai
  diarahkan ke fingerprint / Surat Pernyataan. Tidak ada absen yang diterima
  tanpa verifikasi wajah jika kebijakannya mewajibkan wajah.
- Pemakaian sumber daya server: layanan wajah berjalan di CPU (tanpa GPU),
  perlu diuji kapasitasnya untuk puncak absen pagi (±07.00–08.00).

## 14. Metrik Keberhasilan

- ≥ 95% absen mobile berhasil pada percobaan pertama atau kedua.
- Tingkat *salah tolak* pegawai asli di bawah 2% (diukur dari peninjauan HR).
- Pengajuan *Izin Absen Diluar Kantor* dari kelompok uji coba turun ≥ 70%.
- Tidak ada kasus wajah palsu yang lolos dalam uji penetrasi internal
  (foto, video, layar).

## 15. Tahapan Pengerjaan (usulan)

| Tahap | Isi |
|---|---|
| **1. Fondasi** | Kebijakan Absen + target + prioritas + pratinjau, absen **GPS saja** dengan heuristik G3–G9, tulis ke `AttendanceLog`, menu peninjauan. |
| **2. Wajah** | Container layanan wajah, persetujuan UU PDP, pendaftaran + verifikasi HR, absen GPS + wajah, liveness aktif (F1, F3, F4, F6). |
| **3. Anti-spoofing lanjutan** | Liveness pasif (F2), deteksi titip absen (F5), kamera virtual (F7), retensi & penghapusan otomatis foto. |
| **4. Android (opsional)** | Pembungkus aplikasi Android untuk G1, G2, F7 yang lebih kuat. |

Setiap tahap bisa dirilis terpisah dan diuji coba ke kelompok kecil dulu
berkat kebijakan per bagian/pegawai.
