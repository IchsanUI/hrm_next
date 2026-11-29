// Sorotan kata pada lapisan teks pdf.js (aman dipakai di klien).
// Dipakai pembaca Perpustakaan (components/library-reader.tsx).

const MIN_TERM = 3

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function wordPart(w: string) {
  return w.length < MIN_TERM ? `(?<![\\p{L}\\p{N}])${escapeRegExp(w)}(?![\\p{L}\\p{N}])` : escapeRegExp(w)
}

export type HighlightPatterns = { exact: RegExp; loose: RegExp }

// Dua pola: (1) frasa utuh ("penyedia jasa" → penyedia\s+jasa) + kata
// tunggal; (2) cadangan — semua kata dipisah, dipakai bila frasa tidak
// ditemukan utuh karena lapisan teks pdf.js memotong baris jadi beberapa potongan.
export function buildHighlightPatterns(terms: string[]): HighlightPatterns | null {
  const clean = [...new Set(terms.map((t) => t.trim()).filter((t) => t.length >= 2))].sort((a, b) => b.length - a.length)
  if (!clean.length) return null
  const exact = clean.map((t) => t.split(/\s+/).map(wordPart).join("\\s+")).join("|")
  const words = [...new Set(clean.flatMap((t) => t.split(/\s+/)).filter((w) => w.length >= 2))].sort((a, b) => b.length - a.length)
  return { exact: new RegExp(exact, "giu"), loose: new RegExp(words.map(wordPart).join("|"), "giu") }
}

/**
 * Sorot kecocokan di potongan teks pdf.js. Kecocokan dicari di gabungan semua
 * potongan (dipisah spasi) lalu dipetakan balik ke potongan masing-masing,
 * sehingga frasa yang terpotong antar-baris tetap tersorot. Mengembalikan
 * jumlah sorotan.
 */
export function applyHighlights(divs: HTMLElement[], texts: string[], patterns: HighlightPatterns): number {
  const starts: number[] = []
  let combined = ""
  texts.forEach((text, i) => {
    if (i > 0) combined += " "
    starts.push(combined.length)
    combined += text
  })
  const pattern = combined.match(patterns.exact) ? patterns.exact : patterns.loose
  const ranges = [...combined.matchAll(pattern)].map((m) => [m.index ?? 0, (m.index ?? 0) + m[0].length] as const)

  let r = 0
  texts.forEach((text, i) => {
    const from = starts[i]
    const to = from + text.length
    while (r < ranges.length && ranges[r][1] <= from) r++
    if (r >= ranges.length || ranges[r][0] >= to) return
    const fragment = document.createDocumentFragment()
    let last = 0
    for (let k = r; k < ranges.length && ranges[k][0] < to; k++) {
      const a = Math.max(ranges[k][0], from) - from
      const b = Math.min(ranges[k][1], to) - from
      if (a > last) fragment.append(text.slice(last, a))
      const mark = document.createElement("mark")
      mark.className = k === 0 ? "hris-hl hris-hl-first" : "hris-hl"
      mark.textContent = text.slice(a, b)
      fragment.append(mark)
      last = b
    }
    if (last < text.length) fragment.append(text.slice(last))
    divs[i].replaceChildren(fragment)
  })
  return ranges.length
}
