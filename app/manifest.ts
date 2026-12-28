import type { MetadataRoute } from "next"

import { APP_VERSION } from "@/lib/app-version"

// ?v=<versi> pada ikon: URL berubah tiap rilis, jadi cache Cloudflare/browser
// tidak terus menyajikan ikon lama setelah logo diganti.
const v = `?v=${APP_VERSION}`

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HRIS Bank Gresik",
    short_name: "HRIS",
    description: "Sistem HRIS (Human Resource Information System) & Absensi",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#008069",
    icons: [
      { src: `/icons/icon-192.png${v}`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icons/icon-512.png${v}`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icons/icon-maskable-192.png${v}`, sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: `/icons/icon-maskable-512.png${v}`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }
}
