import { redirect } from "next/navigation"

// Notifikasi digabung ke menu Pengumuman (tab "Notifikasi").
export default function PegawaiNotifikasiPage() {
  redirect("/pegawai/pengumuman?tab=notifikasi")
}
