import type { Session } from "next-auth"

import { prisma } from "@/lib/prisma"
import { parseMenuAccess } from "@/lib/hr-menu-access"

// Koreksi manual jam izin (kedatangan Izin Terlambat, jam keluar Izin
// Pulang Cepat) lewat Monitoring Izin — mengikuti hak akses menu itu:
// Super Admin selalu boleh, HR Admin boleh kalau Super Admin memberinya
// akses menu "Monitoring Izin" di Manajemen Akses HR.
//
// menuAccess dibaca ulang dari database, bukan dari token sesi, supaya
// akses yang baru dicabut langsung berlaku tanpa menunggu login ulang.
export const IZIN_CORRECTION_MENU_KEY = "approval.monitoring" as const

export async function canCorrectIzin(session: Session | null): Promise<boolean> {
  const role = session?.user.role
  if (role === "SUPER_ADMIN") return true
  if (role !== "HR_ADMIN" || !session?.user.id) return false

  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { menuAccess: true },
  })
  return parseMenuAccess(user?.menuAccess).includes(IZIN_CORRECTION_MENU_KEY)
}
