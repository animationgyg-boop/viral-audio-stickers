"use client";

import { useMemo, useState } from "react";
import { Search, Volume2, Flame, Sparkles, UploadCloud, ShieldCheck } from "lucide-react";
import type { Sticker } from "@/lib/supabase";
import { StickerCard } from "./StickerCard";

interface CatalogClientProps {
  initialStickers: Sticker[];
  fromSupabase: boolean;
  errorMessage?: string;
}

const CATEGORIES = [
  { id: "all", label: "Todos" },
  { id: "viral", label: "Virales" },
  { id: "memes", label: "Memes" },
  { id: "risas", label: "Risas" },
  { id: "gaming", label: "Gaming" },
  { id: "vip", label: "VIP" },
];

export function CatalogClient({
  initialStickers,
  fromSupabase,
  errorMessage,
}: CatalogClientProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return initialStickers.filter((s) => {
      const catOk =
        category === "all"
          ? true
          : category === "vip"
            ? s.is_premium
            : (s.category || "viral").toLowerCase() === category;
      if (!catOk) return false;
      if (!q) return true;
      const hay = `${s.title} ${(s.tags || []).join(" ")} ${s.pack_name}`.toLowerCase();
      return hay.includes(q);
    });
  }, [initialStickers, query, category]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-zinc-900 via-zinc-900/95 to-violet-950/50 p-6 sm:p-10">
        <div className="max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#25D366]/30 bg-[#25D366]/10 px-3 py-1 text-xs font-medium text-[#25D366]">
            <Flame className="h-3.5 w-3.5" />
            Stickers con Audio para WhatsApp Web y Móvil
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            Los stickers con sonido más virales, listos en{" "}
            <span className="text-[#25D366]">1 clic</span>.
          </h1>
          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
            Escucha antes de descargar. Cada clip ya viene recortado a 512×512 y bajo 1 MB, optimizado para enviarlo al instante con audio en WhatsApp.
          </p>

          <div className="relative max-w-md pt-2">
            <Search className="pointer-events-none absolute left-3.5 top-5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar sticker viral, risa, meme, #tag..."
              className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#25D366] focus:outline-none"
            />
          </div>
        </div>
      </section>

      {!fromSupabase && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-200">
          <strong>Conexión Supabase pendiente:</strong>{" "}
          {errorMessage || "Ejecuta supabase/schema.sql en el SQL Editor de tu proyecto para activar el catálogo en vivo."}
        </div>
      )}

      {/* Ad Slot placeholder para monetización (AdSense / Ezoic / Banner propio) */}
      <section
        aria-label="Espacio publicitario"
        className="flex items-center justify-between gap-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-5 py-3 text-xs text-zinc-400"
      >
        <span>Espacio reservado para anuncio / patrocinador (AdSense / Banner VIP)</span>
        <span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-zinc-300">728×90 / Responsive</span>
      </section>

      {/* Filtros y Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  category === c.id
                    ? "bg-[#25D366] text-black font-semibold"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <span className="text-xs text-zinc-400">
            {filtered.length} {filtered.length === 1 ? "sticker disponible" : "stickers disponibles"}
          </span>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-10 text-center space-y-2">
            <Volume2 className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="text-sm font-medium text-white">No encontramos stickers con ese filtro.</p>
            <p className="text-xs text-zinc-400">
              Sube nuevos videos usando <code className="text-[#25D366]">npm run sticker:publish -- --input video.mp4</code>.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filtered.map((sticker) => (
              <StickerCard key={sticker.id} sticker={sticker} isDemo={!fromSupabase} />
            ))}
          </div>
        )}
      </section>

      {/* Sección Monetización / Packs VIP */}
      <section
        id="vip"
        className="grid gap-4 rounded-3xl border border-violet-500/25 bg-gradient-to-r from-violet-950/40 to-zinc-900 p-6 sm:grid-cols-3"
      >
        <div className="sm:col-span-2 space-y-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
            <Sparkles className="h-4 w-4" /> MODELO FREEMIUM & PACKS VIP
          </div>
          <h2 className="text-xl font-bold text-white">
            Packs semanales sin anuncios + stickers personalizados
          </h2>
          <p className="text-sm text-zinc-300">
            Descarga individual gratis con anuncios, o desbloquea packs temáticos completos (memes del momento, fútbol, gaming, streamers) y pedidos a medida.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:items-end">
          <a
            href="#como-usar"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition"
          >
            <UploadCloud className="h-4 w-4" />
            Pedir Pack Personalizado
          </a>
          <span className="text-[11px] text-zinc-400">Conecta Stripe / PayPal / MercadoPago / Ko-fi</span>
        </div>
      </section>

      {/* Guía rápida de envío */}
      <section
        id="como-usar"
        className="rounded-3xl border border-white/10 bg-zinc-900/50 p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[#25D366]">
          <ShieldCheck className="h-4 w-4" />
          Cómo enviar estos stickers con audio en WhatsApp
        </div>
        <ol className="grid gap-4 text-sm text-zinc-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 1</span>
            Descarga el clip optimizado desde el botón <strong>Descargar</strong> de cualquier sticker del catálogo.
          </li>
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 2</span>
            Abre <strong>WhatsApp Web</strong> en Chrome/Edge/Brave, selecciona el clip en la extensión de stickers con audio y envíalo al chat.
          </li>
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 3</span>
            En tu celular, toca el sticker recibido y selecciona <strong>Añadir a favoritos</strong> para reenviarlo cuando quieras.
          </li>
        </ol>
      </section>
    </div>
  );
}
