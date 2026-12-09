"use client";

import { useMemo, useState } from "react";
import { Search, Volume2, Flame, Sparkles, Heart, Puzzle, Crown, Package } from "lucide-react";
import {
  STICKER_CATEGORIES,
  formatPrice,
  getPublicMediaUrl,
  type PackWithStickers,
  type Sticker,
} from "@/lib/supabase";
import { StickerCard } from "./StickerCard";

interface CatalogClientProps {
  initialStickers: Sticker[];
  initialPacks?: PackWithStickers[];
  fromSupabase: boolean;
  errorMessage?: string;
}

export function CatalogClient({
  initialStickers,
  initialPacks = [],
  fromSupabase,
  errorMessage,
}: CatalogClientProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);

  // Categorías dinámicas: base + cualquier categoría nueva creada desde la extensión
  const filterTabs = useMemo(() => {
    const baseMap = new Map<string, string>(STICKER_CATEGORIES.map((c) => [c.id, c.label]));
    for (const s of initialStickers) {
      const cat = (s.category || "").trim().toLowerCase();
      if (cat && !baseMap.has(cat)) {
        baseMap.set(cat, cat.charAt(0).toUpperCase() + cat.slice(1));
      }
    }
    return [
      { id: "all", label: "Todos" },
      ...Array.from(baseMap.entries()).map(([id, label]) => ({ id, label })),
      { id: "free", label: "Solo Gratis" },
      { id: "vip", label: "Solo VIP" },
    ];
  }, [initialStickers]);

  const activePack = useMemo(
    () => initialPacks.find((p) => p.id === selectedPackId) || null,
    [initialPacks, selectedPackId]
  );

  const filtered = useMemo(() => {
    if (activePack) return activePack.stickers;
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
  }, [initialStickers, activePack, query, category]);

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
              onChange={(e) => {
                setSelectedPackId(null);
                setQuery(e.target.value);
              }}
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
            {filterTabs.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setSelectedPackId(null);
                  setCategory(c.id);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  !selectedPackId && category === c.id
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

        {activePack && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-500/40 bg-violet-500/15 px-4 py-3 text-xs text-violet-100">
            <span>
              Viendo el pack: <strong>{activePack.name}</strong> ({activePack.stickers.length} stickers)
            </span>
            <button
              type="button"
              onClick={() => setSelectedPackId(null)}
              className="rounded-lg bg-white/10 px-3 py-1 font-semibold hover:bg-white/20"
            >
              Ver todos
            </button>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-10 text-center space-y-2">
            <Volume2 className="mx-auto h-8 w-8 text-zinc-500" />
            <p className="text-sm font-medium text-white">Aún no hay stickers en esta categoría.</p>
            <p className="text-xs text-zinc-400">
              Prueba otra categoría o sube nuevos stickers desde tu extensión Admin.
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

      {/* Sección Packs VIP / Temáticos */}
      <section id="vip" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
              <Sparkles className="h-4 w-4" /> PACKS TEMÁTICOS Y VIP
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Colecciones armadas por packs
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedPackId(null);
              setCategory("vip");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 transition"
          >
            <Crown className="h-3.5 w-3.5" />
            Filtrar Stickers VIP
          </button>
        </div>

        {initialPacks.length === 0 ? (
          <div className="rounded-3xl border border-violet-500/25 bg-gradient-to-r from-violet-950/40 to-zinc-900 p-6 text-sm text-zinc-300">
            Arma tus primeros <strong>Packs VIP o Gratis</strong> desde la pestaña <em>Mis Stickers y Packs</em> en tu extensión Admin y aparecerán aquí automáticamente.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {initialPacks.map((pack) => {
              const cover = pack.cover_thumb_path ? getPublicMediaUrl(pack.cover_thumb_path) : "";
              return (
                <div
                  key={pack.id}
                  className="flex items-center gap-4 rounded-2xl border border-violet-500/25 bg-zinc-900/75 p-4 hover:border-violet-400/50 transition"
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-black border border-white/10 flex items-center justify-center">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={cover} alt={pack.name} className="h-full w-full object-contain" />
                    ) : (
                      <Package className="h-6 w-6 text-violet-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-bold text-white">{pack.name}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          pack.is_premium
                            ? "bg-violet-600 text-white"
                            : "bg-[#25D366] text-black"
                        }`}
                      >
                        {pack.is_premium ? formatPrice(pack.price_cents) : "GRATIS"}
                      </span>
                    </div>
                    <p className="truncate text-xs text-zinc-400 mt-0.5">
                      {pack.description || `${pack.stickers.length} sticker(s) incluidos`}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPackId(pack.id);
                        window.scrollTo({ top: 380, behavior: "smooth" });
                      }}
                      className="mt-2 text-xs font-semibold text-[#25D366] hover:underline"
                    >
                      Ver {pack.stickers.length} sticker(s) del pack →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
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
