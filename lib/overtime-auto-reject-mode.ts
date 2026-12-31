import type { OvertimeAutoRejectMode } from "@prisma/client"

// Label & penjelasan mode batas waktu auto-reject Izin Lembur — file
// terpisah tanpa Prisma Client supaya aman diimpor komponen client.
export const OVERTIME_AUTO_REJECT_MODE_LABEL: Record<OvertimeAutoRejectMode, string> = {
  WITHIN_24_HOURS: "24 jam sejak diajukan",
  END_OF_DAY: "Akhir hari pengajuan",
}

export const OVERTIME_AUTO_REJECT_MODE_HINT: Record<OvertimeAutoRejectMode, string> = {
  WITHIN_24_HOURS:
    "Ditolak bila belum diproses 24 jam sejak diajukan. Contoh: diajukan Senin 16.00, batasnya Selasa 16.00.",
  END_OF_DAY:
    "Ditolak bila belum diproses sampai pukul 23.59 di hari pengajuan. Contoh: diajukan Senin 16.00, batasnya Senin 23.59.",
}
