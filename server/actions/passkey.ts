"use server"

import bcrypt from "bcryptjs"
import { revalidatePath } from "next/cache"
import { AuthError, CredentialsSignin } from "next-auth"
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
  type RegistrationResponseJSON,
} from "@simplewebauthn/server"

import { auth, signIn } from "@/auth"
import { prisma } from "@/lib/prisma"
import { logActivity } from "@/lib/activity-log"
import { createNotification } from "@/lib/notifications"
import {
  MAX_PASSKEYS_PER_USER,
  PASSKEY_RP_NAME,
  consumePasskeyChallenge,
  createPasskeyChallenge,
  getPasskeyRelyingParty,
  isPasskeyEnabled,
  parseTransports,
  passkeyUserHandle,
} from "@/lib/auth/passkey"
import { requireSuperAdmin } from "@/server/actions/access"

type ActionError = { error: string }

function settingsLinkFor(role: string) {
  return role === "EMPLOYEE" ? "/pegawai/pengaturan" : "/admin/pengaturan"
}

function revalidateSettings() {
  revalidatePath("/admin/pengaturan")
  revalidatePath("/pegawai/pengaturan")
}

// ─── Login ────────────────────────────────────────────────────────────────

// Publik (belum login). Tanpa allowCredentials — passkey "discoverable":
// perangkat sendiri yang menawarkan akun yang tersimpan, pegawai tidak perlu
// mengetik username.
export async function startPasskeyLoginAction(): Promise<
  ActionError | { challengeId: string; options: PublicKeyCredentialRequestOptionsJSON }
> {
  if (!(await isPasskeyEnabled())) {
    return { error: "Login dengan passkey sedang dinonaktifkan. Silakan masuk dengan password." }
  }
  const { rpID } = getPasskeyRelyingParty()
  const options = await generateAuthenticationOptions({ rpID, userVerification: "required" })
  const challengeId = await createPasskeyChallenge(options.challenge, "login", null)
  return { challengeId, options }
}

// Sukses → signIn melempar redirect (diteruskan apa adanya). Gagal → pesan.
export async function passkeyLoginAction(
  challengeId: string,
  response: AuthenticationResponseJSON
): Promise<ActionError | undefined> {
  try {
    await signIn("passkey", {
      challengeId,
      response: JSON.stringify(response),
      redirectTo: "/",
    })
  } catch (error) {
    if (error instanceof CredentialsSignin && error.code !== "credentials") {
      const [ourMessage] = error.message.split(". Read more at ")
      return { error: ourMessage || "Login dengan passkey ditolak." }
    }
    if (error instanceof AuthError) {
      return { error: "Login dengan passkey gagal. Silakan masuk dengan password." }
    }
    throw error
  }
}

// ─── Pendaftaran & pengelolaan (Pengaturan Akun) ─────────────────────────

async function requireSessionUser() {
  const session = await auth()
  if (!session?.user.id) return null
  return { userId: Number(session.user.id), username: session.user.username, role: session.user.role }
}

// Wajib ketik ulang password — mencegah orang lain mendaftarkan passkey-nya
// sendiri di sesi yang ditinggal terbuka.
export async function startPasskeyRegistrationAction(
  password: string
): Promise<ActionError | { challengeId: string; options: PublicKeyCredentialCreationOptionsJSON }> {
  const ctx = await requireSessionUser()
  if (!ctx) return { error: "Sesi tidak valid, silakan login ulang." }
  if (!(await isPasskeyEnabled())) return { error: "Fitur passkey sedang dinonaktifkan oleh Super Admin." }

  const user = await prisma.user.findUnique({
    where: { id: ctx.userId },
    select: {
      id: true,
      username: true,
      password: true,
      employee: { select: { fullName: true } },
      passkeyCredentials: { select: { credentialId: true, transports: true } },
    },
  })
  if (!user) return { error: "Akun tidak ditemukan." }
  if (!password || !(await bcrypt.compare(password, user.password))) {
    return { error: "Password salah." }
  }
  if (user.passkeyCredentials.length >= MAX_PASSKEYS_PER_USER) {
    return { error: `Maksimal ${MAX_PASSKEYS_PER_USER} passkey per akun. Hapus yang tidak dipakai terlebih dahulu.` }
  }

  const { rpID } = getPasskeyRelyingParty()
  const options = await generateRegistrationOptions({
    rpName: PASSKEY_RP_NAME,
    rpID,
    userName: user.username,
    userID: passkeyUserHandle(user.id),
    userDisplayName: user.employee?.fullName ?? user.username,
    attestationType: "none",
    // Perangkat yang sudah punya passkey akun ini tidak mendaftar dobel.
    excludeCredentials: user.passkeyCredentials.map((c) => ({
      id: c.credentialId,
      transports: parseTransports(c.transports),
    })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  })
  const challengeId = await createPasskeyChallenge(options.challenge, "register", user.id)
  return { challengeId, options }
}

export async function finishPasskeyRegistrationAction(
  challengeId: string,
  response: RegistrationResponseJSON,
  name: string
): Promise<ActionError | { success: true }> {
  const ctx = await requireSessionUser()
  if (!ctx) return { error: "Sesi tidak valid, silakan login ulang." }

  const label = name.trim().slice(0, 100)
  if (!label) return { error: "Beri nama passkey ini, misalnya \"HP Android\"." }

  const challenge = await consumePasskeyChallenge(challengeId, "register")
  if (!challenge || challenge.userId !== ctx.userId) {
    return { error: "Waktu pendaftaran habis. Silakan ulangi." }
  }

  const { rpID, origin } = getPasskeyRelyingParty()
  let verification: Awaited<ReturnType<typeof verifyRegistrationResponse>>
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
    })
  } catch {
    return { error: "Passkey tidak dapat diverifikasi. Silakan ulangi." }
  }
  if (!verification.verified) {
    return { error: "Passkey tidak dapat diverifikasi. Silakan ulangi." }
  }

  const { credential, credentialDeviceType, credentialBackedUp } = verification.registrationInfo
  const existing = await prisma.passkeyCredential.findUnique({ where: { credentialId: credential.id } })
  if (existing) return { error: "Passkey ini sudah terdaftar." }

  await prisma.passkeyCredential.create({
    data: {
      userId: ctx.userId,
      credentialId: credential.id,
      publicKey: Buffer.from(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports?.join(",") ?? null,
      deviceType: credentialDeviceType,
      backedUp: credentialBackedUp,
      name: label,
    },
  })

  await logActivity({
    userId: ctx.userId,
    username: ctx.username,
    action: "CREATE",
    entityType: "PasskeyCredential",
    description: `${ctx.username} menambahkan passkey "${label}".`,
  })
  // Pemberitahuan keamanan — kalau bukan pemilik akun yang menambahkan,
  // pemilik langsung tahu.
  await createNotification({
    userId: ctx.userId,
    title: "Passkey baru ditambahkan",
    message: `Passkey "${label}" ditambahkan ke akun Anda. Jika bukan Anda, segera hapus dari Pengaturan Akun dan ganti password.`,
    link: settingsLinkFor(ctx.role),
  })

  revalidateSettings()
  return { success: true }
}

export async function deletePasskeyAction(passkeyId: number): Promise<ActionError | { success: true }> {
  const ctx = await requireSessionUser()
  if (!ctx) return { error: "Sesi tidak valid, silakan login ulang." }

  const passkey = await prisma.passkeyCredential.findUnique({ where: { id: passkeyId } })
  if (!passkey || passkey.userId !== ctx.userId) return { error: "Passkey tidak ditemukan." }

  await prisma.passkeyCredential.delete({ where: { id: passkeyId } })
  await logActivity({
    userId: ctx.userId,
    username: ctx.username,
    action: "DELETE",
    entityType: "PasskeyCredential",
    description: `${ctx.username} menghapus passkey "${passkey.name}".`,
  })

  revalidateSettings()
  return { success: true }
}

// ─── Super Admin ──────────────────────────────────────────────────────────

// Mis. HP pegawai hilang — semua passkey akun itu dihapus sekaligus.
export async function adminResetPasskeysAction(userId: number): Promise<ActionError | { success: true }> {
  const session = await auth()
  if (session?.user.role !== "SUPER_ADMIN") return { error: "Hanya Super Admin yang bisa me-reset passkey pengguna." }
  if (Number(session.user.id) === userId) return { error: "Passkey akun Anda sendiri dikelola dari Pengaturan Akun." }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { username: true, role: { select: { name: true } } },
  })
  if (!target) return { error: "Akun tidak ditemukan." }

  const { count } = await prisma.passkeyCredential.deleteMany({ where: { userId } })
  if (count === 0) return { error: "Akun ini tidak punya passkey." }

  await logActivity({
    userId: Number(session.user.id),
    username: session.user.username,
    action: "DELETE",
    entityType: "PasskeyCredential",
    description: `${session.user.username} me-reset ${count} passkey akun "${target.username}".`,
  })
  await createNotification({
    userId,
    title: "Passkey akun Anda di-reset",
    message:
      "Super Admin menghapus semua passkey akun Anda. Login kini dengan password — daftarkan passkey baru dari Pengaturan Akun bila diperlukan.",
    link: settingsLinkFor(target.role.name),
  })

  revalidatePath("/admin/manajemen-pengguna")
  return { success: true }
}

export async function savePasskeySettingsAction(enabled: boolean): Promise<ActionError | { success: true }> {
  let session
  try {
    session = await requireSuperAdmin()
  } catch {
    return { error: "Hanya Super Admin yang bisa mengubah pengaturan passkey." }
  }

  await prisma.passkeySettings.upsert({
    where: { id: 1 },
    create: { id: 1, enabled, updatedByUserId: Number(session.user.id) },
    update: { enabled, updatedByUserId: Number(session.user.id) },
  })
  await logActivity({
    userId: Number(session.user.id),
    username: session.user.username,
    action: "UPDATE",
    entityType: "PasskeySettings",
    description: `${session.user.username} ${enabled ? "mengaktifkan" : "menonaktifkan"} login dengan passkey.`,
  })

  revalidatePath("/admin/keamanan/kebijakan")
  revalidatePath("/login")
  revalidateSettings()
  return { success: true }
}
