import type { Metadata, Viewport } from "next";
import Link from "next/link";
import Script from "next/script";
import { Volume2, Sparkles } from "lucide-react";
import { AuthFavoritesProvider } from "@/components/AuthFavoritesProvider";
import { NavbarAuth } from "@/components/NavbarAuth";
import { PwaInstallButton } from "@/components/PwaInstallButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "AudioStickers.lat | Stickers con Sonido Virales para WhatsApp",
  description:
    "Instala la app, inicia sesión con Google para guardar tus favoritos y lleva stickers con audio virales a tu WhatsApp.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "AudioStickers",
  },
};

export const viewport: Viewport = {
  themeColor: "#090b10",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const channelUrl = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || "https://whatsapp.com";

  return (
    <html lang="es" className="dark">
      <body className="min-h-screen flex flex-col antialiased selection:bg-[#25D366]/30 selection:text-white">
        <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
        <AuthFavoritesProvider>
          <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090b10]/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
              <Link href="/" className="flex items-center gap-2.5 group shrink-0">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#25D366] to-violet-600 text-black shadow-lg shadow-[#25D366]/20">
                  <Volume2 className="h-5 w-5 text-white" />
                </span>
                <div>
                  <span className="block text-base font-bold tracking-tight text-white group-hover:text-[#25D366] transition-colors">
                    AudioStickers.lat
                  </span>
                  <span className="hidden sm:block text-[11px] text-zinc-400">
                    Stickers con sonido · PWA &amp; Favoritos
                  </span>
                </div>
              </Link>

              <nav className="flex items-center gap-2 sm:gap-3">
                <a
                  href="/#vip"
                  className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-sm font-medium text-violet-200 hover:bg-violet-500/25 transition"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  VIP
                </a>
                <PwaInstallButton />
                <NavbarAuth />
                <a
                  href={channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden lg:inline-block rounded-lg bg-[#25D366] px-3.5 py-1.5 text-sm font-semibold text-black hover:bg-[#1fc25c] transition shadow-md shadow-[#25D366]/20"
                >
                  Canal WhatsApp
                </a>
              </nav>
            </div>
          </header>

          <main className="flex-1">{children}</main>

          <footer className="border-t border-white/10 bg-black/40 py-8 text-center text-xs text-zinc-400">
            <div className="mx-auto max-w-6xl px-4 space-y-2">
              <p className="text-zinc-300 font-medium">
                AudioStickers.lat — App PWA de stickers con audio para WhatsApp
              </p>
              <p>
                Proyecto independiente no afiliado con WhatsApp LLC ni Meta.{" "}
                <Link href="/favoritos" className="text-zinc-400 hover:text-white underline underline-offset-2 ml-1">
                  Mis Favoritos
                </Link>{" "}
                ·{" "}
                <Link href="/admin" className="text-zinc-500 hover:text-zinc-300 underline underline-offset-2 ml-1">
                  Admin
                </Link>
              </p>
            </div>
          </footer>
        </AuthFavoritesProvider>
      </body>
    </html>
  );
}
