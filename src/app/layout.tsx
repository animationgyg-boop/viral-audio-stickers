import type { Metadata } from "next";
import Link from "next/link";
import { Volume2, Sparkles } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "WA Audio Stickers | Stickers con Sonido Virales para WhatsApp",
  description:
    "Explora, escucha y descarga stickers con audio virales listos para WhatsApp Web y móvil.",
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
        <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090b10]/85 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
            <Link href="/" className="flex items-center gap-2.5 group">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#25D366] to-violet-600 text-black shadow-lg shadow-[#25D366]/20">
                <Volume2 className="h-5 w-5 text-white" />
              </span>
              <div>
                <span className="block text-base font-bold tracking-tight text-white group-hover:text-[#25D366] transition-colors">
                  AudioStickers.lat
                </span>
                <span className="block text-[11px] text-zinc-400">
                  Stickers con sonido virales
                </span>
              </div>
            </Link>

            <nav className="flex items-center gap-3">
              <a
                href="#como-usar"
                className="hidden sm:inline-block rounded-lg px-3 py-1.5 text-sm text-zinc-300 hover:bg-white/5 hover:text-white transition"
              >
                Cómo enviarlos
              </a>
              <a
                href="#vip"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-sm font-medium text-violet-200 hover:bg-violet-500/25 transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Packs VIP
              </a>
              <a
                href={channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg bg-[#25D366] px-3.5 py-1.5 text-sm font-semibold text-black hover:bg-[#1fc25c] transition shadow-md shadow-[#25D366]/20"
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
              WA Audio Stickers — Catálogo automatizado con FFmpeg + Next.js + Supabase
            </p>
            <p>
              Proyecto independiente no afiliado con WhatsApp LLC ni Meta. Los stickers con sonido requieren una versión compatible de WhatsApp.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
