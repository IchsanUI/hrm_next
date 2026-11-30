import type { MetadataRoute } from "next"

// Sistem internal (HRIS): jangan diindeks mesin pencari. Lapis lain ada di
// metadata robots (app/layout.tsx) dan header X-Robots-Tag (next.config.ts).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  }
}
