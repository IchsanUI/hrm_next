// Kirim form Perpustakaan (berisi PDF) ke route API. Bila jawabannya bukan JSON
// (mis. diblokir firewall/proxy dengan halaman HTML), kembalikan pesan yang jelas
// alih-alih error generik.
export async function postLibraryForm<T extends { error?: string }>(
  url: string,
  formData: FormData
): Promise<T | { error: string }> {
  let response: Response
  try {
    response = await fetch(url, { method: "POST", body: formData, credentials: "same-origin" })
  } catch {
    return { error: "Tidak dapat menghubungi server. Periksa koneksi internet lalu coba lagi." }
  }
  const type = response.headers.get("content-type") ?? ""
  if (!type.includes("application/json")) {
    return {
      error:
        response.status === 403
          ? "Unggahan diblokir oleh firewall jaringan (HTTP 403). Hubungi admin sistem."
          : `Server memberi jawaban tak terduga (HTTP ${response.status}). Coba lagi atau hubungi admin sistem.`,
    }
  }
  try {
    return (await response.json()) as T
  } catch {
    return { error: "Jawaban server tidak terbaca. Coba lagi." }
  }
}
