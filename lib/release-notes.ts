// Catatan rilis per versi. Setiap kali versi aplikasi dinaikkan (package.json),
// TAMBAHKAN satu entri di sini — saat server mulai dengan versi itu, sistem
// membuat DRAF pengumuman "Pembaruan Sistem" (lib/announcement-release.ts) yang
// ditinjau lalu diterbitkan SuperAdmin. Versi tanpa entri tidak membuat draf.
// Tulis dengan bahasa pengguna (apa yang berubah bagi mereka), bukan istilah teknis.
export type ReleaseNote = { title: string; points: string[] }

export const RELEASE_NOTES: Record<string, ReleaseNote> = {
  "1.18.1": {
    title: "Laporan Kehadiran Harian & perbaikan data kehadiran",
    points: [
      "Laporan baru **Kehadiran Harian (Semua Tanggal)** di menu Laporan: satu baris per pegawai per tanggal, termasuk hari tanpa absen, lengkap dengan status Hadir, Tidak Hadir, Izin, Libur, atau Tidak tap pulang.",
      "Laporan **Rekap Kehadiran** kini menampilkan jumlah Hari Kerja, Izin, dan Tidak Hadir.",
      "Perbaikan: pegawai dengan tanggal resign tidak valid kini kembali terhitung di Dashboard Absensi dan laporan kehadiran. Kolom tanggal resign di form pegawai juga punya tombol **Kosongkan**.",
      "Daftar Komponen Gaji bawaan tersedia otomatis pada instalasi baru.",
    ],
  },
  "1.18.0": {
    title: "Pengingat absen masuk & pulang",
    points: [
      "HRIS kini dapat mengirim **pengingat pribadi** bila absen masuk Anda belum tercatat beberapa saat setelah jam masuk, atau absen pulang belum tercatat setelah jam pulang, sesuai jam kerja masing-masing.",
      "Pengingat tidak dikirim saat hari libur, saat Anda sedang izin/cuti, atau bila Anda sudah mengajukan Izin Terlambat, Izin Lembur, atau Izin Pulang Cepat. Jika menerima pengingat padahal sudah absen, abaikan saja.",
      "Pesan penutup notifikasi **Absen Berhasil** kini punya lebih banyak variasi, termasuk parikan khas Gresik.",
    ],
  },
  "1.17.0": {
    title: "Dashboard Izin, pratinjau surat, dan perbaikan lainnya",
    points: [
      "Menu baru **Dashboard Izin** untuk Admin: lihat siapa yang paling sering lembur, izin terlambat, izin tidak masuk, pulang cepat, meninggalkan kantor, dan lupa absen, lengkap dengan tren 12 bulan.",
      "Di **Monitoring Izin**, tombol **Lihat Surat** menampilkan surat dalam format cetak langsung di layar, termasuk pengajuan yang masih diproses (diberi tanda DRAF).",
      "Surat izin yang dicetak kini dilengkapi **barcode nomor surat**.",
      "Batas waktu auto-reject Izin Lembur kini bisa dipilih: 24 jam sejak diajukan, atau sampai akhir hari pengajuan.",
      "Halaman yang memuat ulang otomatis kini berhenti saat tab tidak dibuka dan bisa dialihkan ke mode manual, sehingga lebih ringan.",
      "Perbaikan: pengumuman tidak lagi terkirim berkali-kali saat tombol Terbitkan diklik beberapa kali.",
    ],
  },
  "1.16.0": {
    title: "Masuk HRIS dengan Passkey",
    points: [
      "Kini Anda bisa masuk HRIS **tanpa mengetik password** — cukup sidik jari, Face ID, atau PIN layar HP/laptop lewat tombol **Masuk dengan Passkey** di halaman login.",
      "Daftarkan passkey dari **Pengaturan Akun → Passkey**. Fitur ini opsional, dan password tetap bisa dipakai sebagai cadangan.",
      "Panduan lengkapnya tersedia di Pusat Bantuan dan panduan pegawai bagian Pengaturan Akun.",
    ],
  },
  "1.15.0": {
    title: "Koreksi jam Izin Pulang Cepat oleh Admin",
    points: [
      "Jika jam keluar **Izin Pulang Cepat** tidak tercatat dari mesin absensi (misalnya lupa tap), Admin kini dapat mengisinya dari Monitoring Izin. Keterangan pengisian manual tampil di detail izin.",
      "Koreksi jam kedatangan Izin Terlambat dan jam keluar Izin Pulang Cepat kini dapat dilakukan oleh Admin yang diberi akses menu **Monitoring Izin**.",
    ],
  },
  "1.14.1": {
    title: "Pencatatan jam keluar Izin Pulang Cepat lebih akurat",
    points: [
      "Jam keluar **Izin Pulang Cepat** kini tetap tercatat walaupun Anda pulang jauh lebih awal dari rencana, dan tap masuk pagi tidak lagi terbaca sebagai jam keluar.",
      "Untuk pengajuan susulan (diajukan setelah pulang), jam keluar diambil dari tap mesin absensi saat Anda pulang.",
    ],
  },
  "1.14.0": {
    title: "Izin Terlambat & Pulang Cepat tersambung otomatis dengan mesin absensi",
    points: [
      "**Izin Terlambat**: kedatangan kini terkonfirmasi otomatis begitu Anda tap di mesin absensi, tidak perlu lagi menekan tombol konfirmasi. Tombol konfirmasi tetap tersedia sebagai cadangan.",
      "**Izin Pulang Cepat**: jam keluar Anda kini tercatat otomatis dari tap mesin absensi dan tampil di detail izin.",
      "Izin Pulang Cepat diberi tanda **Pulang sebelum izin disetujui** atau **Lebih awal dari rencana** bila sesuai, sebagai informasi untuk Anda dan HR.",
    ],
  },
  "1.13.0": {
    title: "Pengumuman hari libur otomatis dan tampilan pengumuman penting",
    points: [
      "Pengumuman **hari libur nasional & cuti bersama** kini bisa dikirim otomatis oleh HRIS menjelang tanggal liburnya.",
      "Kartu **pengumuman penting** di dashboard kini berwarna solid dengan tombol **Baca selengkapnya** agar lebih mudah terlihat.",
    ],
  },
  "1.12.0": {
    title: "Approval Center & Riwayat Izin lebih nyaman di HP",
    points: [
      "**Approval Center** dan **Riwayat Izin** kini tampil sebagai kartu di HP, jadi tidak perlu digeser ke samping. Setujui, tolak, detail, dan hapus tetap bisa dilakukan dari kartu.",
      "Filter jenis izin dan tanggal di Riwayat Izin disusun ulang agar pas di layar HP.",
    ],
  },
  "1.11.0": {
    title: "Surat Keterangan Kerja, 2FA untuk semua pegawai, dan perbaikan tampilan",
    points: [
      "Menu **Dokumen Saya**: ajukan **Surat Keterangan Kerja** (Bahasa Indonesia/Inggris) secara mandiri. Surat yang terbit bisa diunduh dan keasliannya dicek lewat **kode QR**.",
      "**Autentikasi Dua Faktor (2FA)** kini bisa diaktifkan semua pegawai dari Pengaturan Akun sebagai pengaman tambahan saat login.",
      "Menu yang sedang dalam pengembangan atau pemeliharaan kini ditandai **gembok** beserta keterangannya.",
      "Halaman login kini punya tombol **tema terang/gelap**.",
      "Pusat Bantuan diperbarui dengan pertanyaan seputar 2FA dan Dokumen Saya.",
    ],
  },
  "1.10.0": {
    title: "Pengumuman, Riwayat Izin di dashboard, dan tampilan baru",
    points: [
      "Menu **Pengumuman**: informasi dari admin dan Personalia kini tampil di lonceng, dashboard, dan halaman Pengumuman.",
      "**Notifikasi** kini menjadi satu dengan menu Pengumuman (tab Notifikasi), lengkap dengan tanda belum dibaca.",
      "Dashboard pegawai menampilkan **Riwayat Izin bulan ini** beserta posisi prosesnya.",
      "Kartu **Akses Cepat Izin** kini menghitung pengajuan bulan berjalan dan berwarna senada dengan kartu profil.",
      "Tampilan **Riwayat Absensi** dirapikan, termasuk di HP.",
    ],
  },
}
