// Pengaman CSRF sederhana untuk route handler yang mengubah data (POST). Server
// Action Next.js punya pemeriksaan Origin sendiri; route handler biasa tidak,
// jadi diperiksa di sini: permintaan harus datang dari halaman situs ini.
export function isSameOriginRequest(request: Request) {
  const site = request.headers.get("sec-fetch-site")
  if (site && site !== "same-origin" && site !== "none") return false
  const origin = request.headers.get("origin")
  if (!origin) return site === "same-origin" || site === "none"
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
  try {
    return !!host && new URL(origin).host === host
  } catch {
    return false
  }
}
