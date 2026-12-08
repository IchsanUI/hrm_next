import type { AnnouncementCategoryValue } from "@/lib/announcement-labels"

// Kerangka pengumuman yang sering dipakai. Bagian dalam [kurung siku] adalah
// isian yang harus diganti pembuat sebelum terbit.
export type AnnouncementTemplate = {
  key: string
  label: string
  category: AnnouncementCategoryValue
  title: string
  body: string
  pinned?: boolean
  mustAcknowledge?: boolean
}

export const ANNOUNCEMENT_TEMPLATES: AnnouncementTemplate[] = [
  {
    key: "pemeliharaan",
    label: "Pemeliharaan sistem",
    category: "PEMELIHARAAN",
    title: "Pemeliharaan sistem HRIS [hari, tanggal]",
    body: "HRIS tidak dapat diakses pada **[hari, tanggal]** pukul **[jam mulai] – [jam selesai]** WIB karena pemeliharaan sistem.\n\n- Mohon selesaikan pengisian dan pengajuan sebelum waktu tersebut.\n- Data yang sudah disimpan tetap aman.\n\nSetelah pemeliharaan selesai, sistem dapat digunakan kembali seperti biasa. Mohon maaf atas ketidaknyamanannya.",
    pinned: true,
  },
  {
    key: "versi-baru",
    label: "Pembaruan versi",
    category: "PEMBARUAN_SISTEM",
    title: "Pembaruan HRIS versi [nomor versi]",
    body: "Versi baru HRIS sudah tersedia. Yang berubah:\n\n- [perubahan pertama]\n- [perubahan kedua]\n\nJika tampilan belum berubah, muat ulang halaman (Ctrl+Shift+R) atau tutup lalu buka kembali aplikasinya.",
  },
  {
    key: "cuti-bersama",
    label: "Cuti bersama / libur",
    category: "KEPEGAWAIAN",
    title: "Cuti bersama dan libur [nama hari/periode]",
    body: "Sesuai ketentuan, pada **[tanggal]** ditetapkan sebagai **[cuti bersama/hari libur]**.\n\n- Kantor tutup pada: [tanggal]\n- Mulai bekerja kembali: [tanggal]\n- Pegawai yang bertugas pada hari tersebut: [keterangan]\n\nMohon menyesuaikan jadwal pekerjaan.",
  },
  {
    key: "kebijakan",
    label: "Kebijakan / SK baru",
    category: "KEPEGAWAIAN",
    title: "[Judul kebijakan / nomor SK]",
    body: "Diberitahukan bahwa mulai **[tanggal berlaku]** berlaku **[nama kebijakan / nomor SK]**.\n\nPokok perubahan:\n\n- [poin pertama]\n- [poin kedua]\n\nDokumen lengkap terlampir. Mohon dibaca dan dipahami oleh seluruh pegawai.",
    mustAcknowledge: true,
  },
  {
    key: "kegiatan",
    label: "Kegiatan kantor",
    category: "UMUM",
    title: "[Nama kegiatan]",
    body: "Akan dilaksanakan **[nama kegiatan]**.\n\n- Hari/tanggal: [hari, tanggal]\n- Waktu: [jam]\n- Tempat: [lokasi]\n\n[keterangan tambahan]",
  },
  {
    key: "mendesak",
    label: "Informasi mendesak",
    category: "MENDESAK",
    title: "[Judul informasi mendesak]",
    body: "[Uraikan hal yang perlu segera diketahui dan tindakan yang diminta.]\n\nBatas waktu: **[tanggal/jam]**.",
    pinned: true,
    mustAcknowledge: true,
  },
]
