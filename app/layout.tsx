import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { ToastListener } from "@/components/toast-listener";
import { ServiceWorkerRegister } from "@/components/service-worker-register";
import { ConsoleSignature } from "@/components/console-signature";
import { APP_AUTHOR, APP_CREATOR } from "@/lib/app-signature";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "HRIS Bank Gresik",
  description: "Sistem HRIS (Human Resource Information System) & Absensi",
  // Sistem internal: tidak boleh muncul di hasil pencarian (Google dsb.).
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true, "max-snippet": 0 },
  },
  // Tanda tangan pembuat — tidak tampil di layar, terbaca di sumber halaman.
  authors: [{ name: APP_AUTHOR }],
  creator: APP_AUTHOR,
  generator: APP_CREATOR,
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "HRIS",
  },
};

export const viewport: Viewport = {
  themeColor: "#008069",
};

// Script blocking kecil di <head> — dijalankan browser SEBELUM sempat
// menggambar apa pun, jadi class "dark" (kalau memang preferensinya gelap)
// sudah terpasang sebelum first paint. Tanpa ini, halaman selalu digambar
// terang dulu (karena server tidak tahu localStorage), baru "berkedip" ke
// gelap setelah ThemeProvider jalan di client — lihat components/theme-provider.tsx
// (STORAGE_KEY di sana HARUS tetap sinkron dengan "theme" di sini).
const THEME_INIT_SCRIPT = `
(function () {
  try {
    var theme = localStorage.getItem("theme") || "system";
    var resolved = theme === "system"
      ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")
      : theme;
    if (resolved === "dark") document.documentElement.classList.add("dark");
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          {children}
          <ToastListener />
          <ConsoleSignature />
          <Toaster position="top-right" />
          <ServiceWorkerRegister />
        </ThemeProvider>
      </body>
    </html>
  );
}
