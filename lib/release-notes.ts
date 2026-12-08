// Catatan rilis per versi. Setiap kali versi aplikasi dinaikkan (package.json),
// TAMBAHKAN satu entri di sini — saat server mulai dengan versi itu, sistem
// membuat DRAF pengumuman "Pembaruan Sistem" (lib/announcement-release.ts) yang
// ditinjau lalu diterbitkan SuperAdmin. Versi tanpa entri tidak membuat draf.
// Tulis dengan bahasa pengguna (apa yang berubah bagi mereka), bukan istilah teknis.
export type ReleaseNote = { title: string; points: string[] }

export const RELEASE_NOTES: Record<string, ReleaseNote> = {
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
