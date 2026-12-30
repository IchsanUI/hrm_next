import { redirect } from "next/navigation"

import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { computePasswordStatus, getPasswordPolicy } from "@/lib/password-policy"
import { Breadcrumb } from "@/components/breadcrumb"
import { UserManagementTable } from "@/components/user-management-table"
import { BlockedIpTable } from "@/components/blocked-ip-table"

export default async function ManajemenPenggunaPage() {
  const session = await auth()
  if (session?.user.role !== "SUPER_ADMIN") {
    redirect("/admin/dashboard")
  }

  const users = await prisma.user.findMany({
    include: {
      role: true,
      employee: { select: { fullName: true, employeeNumber: true } },
      _count: { select: { passkeyCredentials: true } },
    },
    orderBy: { username: "asc" },
  })
  const userIds = users.map((u) => u.id)

  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const [lastLogins, failedLogins] = await Promise.all([
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { action: "LOGIN", userId: { in: userIds } },
      _max: { createdAt: true },
    }),
    prisma.activityLog.groupBy({
      by: ["userId"],
      where: { action: "LOGIN_FAILED", userId: { in: userIds }, createdAt: { gte: sevenDaysAgo } },
      _count: { _all: true },
    }),
  ])
  const lastLoginMap = new Map(lastLogins.map((l) => [l.userId, l._max.createdAt]))
  const failedLoginMap = new Map(failedLogins.map((l) => [l.userId, l._count._all]))

  const passwordPolicy = await getPasswordPolicy()

  const ipBlocks = await prisma.loginIpBlock.findMany({
    where: {
      OR: [{ permanentlyBlocked: true }, { blockedUntil: { gt: new Date() } }],
    },
    orderBy: { updatedAt: "desc" },
  })

  return (
    <div>
      <Breadcrumb
        items={[
          { label: "Dashboard", href: "/admin/dashboard" },
          { label: "Manajemen Pengguna" },
        ]}
      />
      <h1 className="mb-1 text-2xl font-semibold">Manajemen Pengguna</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Kelola siklus hidup akun login — buat akun sistem, reset password,
        aktifkan/nonaktifkan akun, dan ubah role akun sistem. Akun yang
        terhubung ke data pegawai tetap dikelola lewat Manajemen Akses HR
        untuk akses menunya.
      </p>
      <UserManagementTable
        users={users.map((u) => ({
          id: u.id,
          username: u.username,
          isActive: u.isActive,
          role: u.role.name,
          employeeId: u.employeeId,
          employeeFullName: u.employee?.fullName ?? null,
          employeeNumber: u.employee?.employeeNumber ?? null,
          lastLoginAt: lastLoginMap.get(u.id) ?? null,
          failedLoginCount: failedLoginMap.get(u.id) ?? 0,
          isLocked: u.lockedAt !== null,
          twoFactorEnabled: u.totpEnabledAt !== null,
          passkeyCount: u._count.passkeyCredentials,
          passwordStatus: computePasswordStatus(u, passwordPolicy),
        }))}
        currentUserId={Number(session.user.id)}
      />

      <div className="mt-10">
        <h2 className="mb-1 text-lg font-semibold">IP Diblokir</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          Alamat IP yang berulang kali gagal login (username tidak
          terdaftar, atau salah password ke beberapa akun berbeda) —
          tertahan sementara (cooldown berjenjang) atau diblokir permanen
          setelah gagal ke akun/username ke-4 yang berbeda. Gagal berkali-kali
          ke akun yang SAMA (mis. lupa password sendiri) tidak dihitung di
          sini — itu ditangani lockout per-akun di Manajemen Pengguna.
        </p>
        <BlockedIpTable
          rows={ipBlocks.map((b) => ({
            id: b.id,
            ip: b.ip,
            failedAttemptCount: b.failedAttemptCount,
            blockedUntil: b.blockedUntil,
            permanentlyBlocked: b.permanentlyBlocked,
            lastUsername: b.lastUsername,
            updatedAt: b.updatedAt,
          }))}
        />
      </div>
    </div>
  )
}
