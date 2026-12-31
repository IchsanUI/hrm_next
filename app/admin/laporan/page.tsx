"use client"

import { useState } from "react"
import { toast } from "sonner"
import {
  CalendarCheck2,
  FileClock,
  Users,
  Wallet,
  Clock,
  FileSpreadsheet,
  HeartPulse,
  Car,
  type LucideIcon,
} from "lucide-react"

import { Breadcrumb } from "@/components/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ReportMonthDialog, type SuratReportOption } from "@/components/report-month-dialog"

type ReportOption = {
  label: string
  description: string
  icon: LucideIcon
  // Kalau ada, tombolnya jadi link download langsung ke route ini alih-alih toast stub.
  downloadHref?: string
  // Tombol unduhan kedua (opsional) — mis. versi lengkap per-pegawai (satu sheet per orang).
  downloadHrefFull?: string
  downloadFullLabel?: string
  // Kalau ada, kartu ini render beberapa tombol Type Surat (bukan satu tombol
  // "Lihat Laporan") — tiap tombol buka modal pemilihan bulan.
  suratOptions?: SuratReportOption[]
}

const SURAT_IZIN_CUTI: SuratReportOption[] = [
  {
    key: "rekap-absen-kpi",
    label: "Rekap Absen (KPI)",
    downloadPath: "/api/laporan/rekap-absen-kpi",
    formatDescription:
      "Satu baris per pegawai (Nama), berisi rekap Tidak Masuk (Potong Cuti/Surat Ket. Dokter/Dispensasi/Jumlah), Terlambat (Ijin/Tidak Ijin/Menit), Pulang Cepat, Ijin Meninggalkan Kantor, dan Keterangan selama sebulan.",
  },
  { key: "rekap-absen-gaji", label: "Rekap Absen (Gaji)" },
  { key: "rekap-ijin-kpi", label: "Rekap Ijin (KPI)" },
  { key: "rekap-ijin-gaji", label: "Rekap Ijin (Gaji)" },
]

const SURAT_LEMBUR: SuratReportOption[] = [
  {
    key: "rekap-lembur",
    label: "Rekap Lembur",
    downloadPath: "/api/laporan/rekap-lembur",
    formatDescription:
      "Satu baris per pengajuan lembur yang selesai (Nama, Jabatan, Tanggal, Jam, Jumlah Menit, Keterangan, Lampiran, Tarif, Total, Pajak, Penerimaan, Rekening Tabungan), diurutkan per bagian lalu tanggal.",
  },
]

const SURAT_PAYROLL: SuratReportOption[] = [
  {
    key: "data-kehadiran-pegawai",
    label: "Data Gaji Kehadiran Pegawai",
    downloadPath: "/api/laporan/data-kehadiran-pegawai",
    formatDescription:
      "Satu baris per pegawai (No, Nama, No HP, Gaji Kehadiran) — nominal tunjangan kehadiran hasil hitungan periode tersebut.",
  },
]

const SURAT_KEHADIRAN: SuratReportOption[] = [
  {
    key: "rekap-kehadiran",
    label: "Rekap Kehadiran (Data Absensi Tersimpan)",
    downloadPath: "/api/laporan/rekap-kehadiran",
    formatDescription:
      "Satu baris per pegawai (Nama, Bagian, Jabatan), berisi rekap Hari Kerja, Hadir (Hari), Izin (Hari), Tidak Hadir (Hari), Terlambat (Jumlah & Total Menit), dan Pulang Cepat (Jumlah & Total Menit) selama sebulan — bukan daftar tap mentah per hari. Diambil dari data absensi yang sudah tersinkron ke sistem, bukan live langsung dari mesin.",
  },
  {
    key: "kehadiran-harian",
    label: "Kehadiran Harian (Semua Tanggal)",
    downloadPath: "/api/laporan/kehadiran-harian",
    formatDescription:
      "Satu baris per pegawai per tanggal, TERMASUK hari tanpa tap (No, PIN, Nama, Bagian, Tanggal, Hari, Jam & Lokasi Masuk/Pulang, Status, Keterangan). Status: Hadir, Tidak tap pulang, Tidak Hadir (hari kerja tanpa tap & tanpa izin disetujui), Izin, Libur, atau Bukan hari kerja; pengajuan yang belum disetujui dicatat di Keterangan. Dilengkapi sheet Ringkasan per pegawai beserta daftar tanggal tidak hadir.",
    withEmployeeFilter: true,
    withMonthRange: true,
  },
  {
    key: "absensi-mentah",
    label: "Export Data Mentah",
    downloadPath: "/api/laporan/absensi-mentah",
    formatDescription:
      "Satu baris per tap mesin fingerprint apa adanya tanpa diringkas (No, PIN, Nama, Lokasi, Tanggal, Jam, Verifikasi, Tipe) — format sama dengan ekspor mesin, untuk audit/arsip, diurutkan berdasarkan Nama lalu waktu.",
    withEmployeeFilter: true,
    withMonthRange: true,
  },
]

const SURAT_KLAIM_KESEHATAN: SuratReportOption[] = [
  {
    key: "rekap-klaim-kesehatan",
    label: "Rekap Klaim Bulanan",
    downloadPath: "/api/laporan/rekap-klaim-kesehatan",
    formatDescription:
      "Tiga sheet: Ringkasan per Pegawai (jumlah & nominal klaim yang diajukan, disetujui, dan dibayar di bulan ini, beserta plafon, terpakai, dan sisa tahun berjalan), Klaim Diajukan (rincian klaim yang masuk di bulan ini lengkap dengan status & Nota Dinas), dan Pembayaran (klaim yang dibayar di bulan ini beserta metodenya).",
  },
  {
    key: "rekap-plafon-klaim",
    label: "Rekap Plafon (per Periode)",
    downloadPath: "/api/klaim-kesehatan/rekap",
    formatDescription:
      "Rekap plafon per pegawai untuk PERIODE PLAFON yang memuat bulan yang dipilih (awal periode diatur di Pengaturan Klaim Kesehatan): plafon, terpakai, sedang diproses, sisa, dan jumlah klaim, ditambah sheet rincian semua klaim periode itu (Nota Dinas, disposisi, tanggal & metode bayar).",
  },
]

const SURAT_KENDARAAN: SuratReportOption[] = [
  {
    key: "rekap-kendaraan",
    label: "Rekap Kendaraan Dinas",
    downloadPath: "/api/laporan/rekap-kendaraan",
    formatDescription:
      "Tiga sheet untuk booking yang dimulai di bulan ini: Rincian Booking (pemohon, mobil, waktu, tujuan, keperluan, sopir, status, petugas, KM awal/akhir, jarak, kondisi kembali), Rekap per Mobil (jumlah booking per status, jam pakai, dan jarak tempuh), dan Rekap per Pemohon.",
  },
]

const REPORTS: ReportOption[] = [
  {
    label: "Laporan Kehadiran",
    description: "Rekap kehadiran & keterlambatan pegawai per periode, dari data mesin fingerprint.",
    icon: CalendarCheck2,
    suratOptions: SURAT_KEHADIRAN,
  },
  {
    label: "Laporan Izin & Cuti",
    description: "Rekap pengajuan izin, cuti, dan sakit per pegawai/bagian.",
    icon: FileClock,
    suratOptions: SURAT_IZIN_CUTI,
  },
  {
    label: "Laporan Data Pegawai",
    description: "Ekspor data kepegawaian lengkap untuk kebutuhan pelaporan.",
    icon: Users,
    downloadHref: "/api/laporan/data-pegawai",
    downloadHrefFull: "/api/laporan/data-pegawai-full",
    downloadFullLabel: "Unduh Data Pegawai Full",
  },
  {
    label: "Laporan Lembur",
    description: "Rekap pengajuan & realisasi lembur pegawai.",
    icon: Clock,
    suratOptions: SURAT_LEMBUR,
  },
  {
    label: "Laporan Payroll",
    description: "Rekap gaji & tunjangan kehadiran per periode payroll yang sudah digenerate.",
    icon: Wallet,
    suratOptions: SURAT_PAYROLL,
  },
  {
    label: "Laporan Klaim Kesehatan",
    description: "Rekap klaim per bulan dan posisi plafon klaim pegawai per tahun.",
    icon: HeartPulse,
    suratOptions: SURAT_KLAIM_KESEHATAN,
  },
  {
    label: "Laporan Kendaraan Dinas",
    description: "Rekap booking mobil kantor, pemakaian per mobil, dan jarak tempuh per bulan.",
    icon: Car,
    suratOptions: SURAT_KENDARAAN,
  },
]

export default function LaporanPage() {
  const [activeSurat, setActiveSurat] = useState<SuratReportOption | null>(null)

  function handleOpen(label: string) {
    toast.info(`"${label}" akan didiskusikan & dibangun bertahap.`)
  }

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Laporan" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Laporan</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Kumpulan laporan rekap data kepegawaian, kehadiran, dan izin. Fitur ini
        akan dibangun bertahap.
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((report) => {
          const Icon = report.icon
          return (
            <Card key={report.label}>
              <CardHeader className="flex-row items-start gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="size-4.5" />
                </span>
                <div>
                  <CardTitle>{report.label}</CardTitle>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {report.description}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 border-t pt-4">
                {report.suratOptions ? (
                  report.suratOptions.map((surat) => (
                    <Button
                      key={surat.key}
                      variant="outline"
                      size="sm"
                      onClick={() => setActiveSurat(surat)}
                    >
                      {surat.downloadPath ? (
                        <FileSpreadsheet className="size-3.5 text-emerald-600" />
                      ) : null}
                      {surat.label}
                    </Button>
                  ))
                ) : report.downloadHref ? (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<a href={report.downloadHref} download />}
                  >
                    <FileSpreadsheet className="size-3.5 text-emerald-600" />
                    Unduh Laporan
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleOpen(report.label)}
                  >
                    Lihat Laporan
                  </Button>
                )}
                {report.downloadHrefFull ? (
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={<a href={report.downloadHrefFull} download />}
                  >
                    <FileSpreadsheet className="size-3.5 text-emerald-600" />
                    {report.downloadFullLabel ?? "Unduh Laporan Lengkap"}
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <ReportMonthDialog
        report={activeSurat}
        onOpenChange={(open) => !open && setActiveSurat(null)}
      />
    </div>
  )
}
