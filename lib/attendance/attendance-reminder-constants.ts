import { toTitleCase } from "@/lib/utils"

// Bagian pengingat absen yang aman dipakai di client (halaman pengaturan
// menampilkan contoh pesan yang PERSIS sama dengan yang dikirim) — logika
// pengiriman ada di lib/attendance/attendance-reminder.ts.

export type AttendanceReminderKind = "CHECK_IN" | "CHECK_OUT"

export const ATTENDANCE_REMINDER_GRACE_LIMITS = { min: 0, max: 180 } as const

function salutation(now: Date) {
  const h = now.getHours()
  if (h < 11) return "Selamat pagi"
  if (h < 15) return "Selamat siang"
  if (h < 18) return "Selamat sore"
  return "Selamat malam"
}

export function attendanceReminderMessage(type: AttendanceReminderKind, name: string, at: string, now: Date) {
  const greet = `${salutation(now)}, ${toTitleCase(name)}.`
  if (type === "CHECK_IN") {
    return {
      title: "Absen masuk Anda belum tercatat",
      message: `${greet} Sampai pukul ${at} absen masuk Anda hari ini belum tercatat. Jika hari ini Anda tidak masuk atau sedang ada kendala, mohon segera ajukan izin. Abaikan pesan ini jika Anda sudah absen.`,
      link: "/pegawai/ajukan-izin",
    }
  }
  return {
    title: "Absen pulang Anda belum tercatat",
    message: `${greet} Sampai pukul ${at} absen pulang Anda hari ini belum tercatat. Jika Anda sedang lembur, mohon segera ajukan Izin Lembur. Jika ada kendala saat absen, silakan ajukan Izin Tidak Absen. Abaikan pesan ini jika Anda sudah absen.`,
    link: "/pegawai/ajukan-izin",
  }
}

