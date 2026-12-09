"use client";

import { useMemo, useState } from "react";
import { Search, Volume2, Flame, Sparkles, Heart, Puzzle, Crown } from "lucide-react";
import { STICKER_CATEGORIES, type Sticker } from "@/lib/supabase";
import { StickerCard } from "./StickerCard";

interface CatalogClientProps {
  initialStickers: Sticker[];
  fromSupabase: boolean;
  errorMessage?: string;
}

const FILTER_TABS = [
  { id: "all", label: "Todos" },
  ...STICKER_CATEGORIES,
  { id: "free", label: "Solo Gratis" },
  { id: "vip", label: "Solo VIP" },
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
            : category === "free"
              ? !s.is_premium
              : (s.category || "viral").toLowerCase() === category;
      if (!catOk) return false;
      if (!q) return true;
      const hay = `${s.title} ${(s.tags || []).join(" ")} ${s.pack_name} ${s.category}`.toLowerCase();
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
            App PWA · Google Favoritos · WhatsApp Web
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
            Stickers con audio virales, en tus{" "}
            <span className="text-[#25D366]">Favoritos</span>.
          </h1>
          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
            Escucha el catálogo por categorías, inicia sesión con Google para guardar tus favoritos ❤️ y envíalos al contacto que quieras desde la extensión en WhatsApp Web.
          </p>

          <div className="relative max-w-md pt-2">
            <Search className="pointer-events-none absolute left-3.5 top-5 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar sticker viral, risa, anime, #tag..."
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

      {/* Espacio publicitario */}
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
            {FILTER_TABS.map((c) => (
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
            <p className="text-sm font-medium text-white">Aún no hay stickers en esta categoría.</p>
            <p className="text-xs text-zinc-400">
              Prueba otra categoría o agrega stickers desde el panel de administración.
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
            <Sparkles className="h-4 w-4" /> STICKERS GRATIS Y PACKS VIP
          </div>
          <h2 className="text-xl font-bold text-white">
            Acceso inmediato a stickers gratis o exclusivos VIP
          </h2>
          <p className="text-sm text-zinc-300">
            Los stickers marcados como <strong>GRATIS</strong> se añaden directo desde nuestro Canal de WhatsApp. Los stickers <strong>VIP</strong> desbloquean acceso privado y envío personalizado a tu número.
          </p>
        </div>
        <div className="flex flex-col justify-center gap-2 sm:items-end">
          <button
            type="button"
            onClick={() => setCategory("vip")}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-500 transition"
          >
            <Crown className="h-4 w-4" />
            Ver Stickers VIP
          </button>
          <span className="text-[11px] text-zinc-400">Entrega directa por WhatsApp</span>
        </div>
      </section>

      {/* Guía rápida de Favoritos + Extensión */}
      <section
        id="como-usar"
        className="rounded-3xl border border-white/10 bg-zinc-900/50 p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[#25D366]">
          <Heart className="h-4 w-4 fill-current text-rose-400" />
          Cómo guardar favoritos y enviarlos en WhatsApp (3 pasos)
        </div>
        <ol className="grid gap-4 text-sm text-zinc-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 1 · REGÍSTRATE CON GOOGLE</span>
            Entra con tu cuenta de Google en un clic para tener tu propia colección sincronizada.
          </li>
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 2 · GUARDA FAVORITOS</span>
            Escucha los stickers y pulsa <strong>Guardar Favorito ❤️</strong> en los que más te gusten.
          </li>
          <li className="rounded-2xl border border-white/5 bg-black/40 p-4">
            <span className="block text-xs font-bold text-[#25D366] mb-1">PASO 3 · ENVÍA EN WHATSAPP WEB</span>
            Conecta tus favoritos con la extensión de Chrome y elige exactamente a qué contacto mandarlos.
          </li>
        </ol>
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <Puzzle className="h-3.5 w-3.5 text-[#25D366]" />
          Luego de recibirlos en tu chat, puedes marcarlos como favoritos también en tu celular.
        </div>
      </section>
    </div>
  );
}
