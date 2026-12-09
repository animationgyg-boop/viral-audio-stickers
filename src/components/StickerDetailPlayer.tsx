"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Play, Pause, Lock, Crown, Share2, Check, Heart, Puzzle } from "lucide-react";
import {
  formatPrice,
  supabase,
  type Sticker,
} from "@/lib/supabase";
import { useAuthFavorites } from "./AuthFavoritesProvider";

interface Props {
  sticker: Sticker;
  previewUrl: string;
  thumbUrl: string;
}

export function StickerDetailPlayer({ sticker, previewUrl, thumbUrl }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { favoriteIds, toggleFavorite } = useAuthFavorites();
  const [playing, setPlaying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [plays, setPlays] = useState(sticker.plays_count || 0);

  const isFav = favoriteIds.has(sticker.id);
  const hasCheckout = Boolean(sticker.checkout_url && /^https?:\/\//i.test(sticker.checkout_url));
  const priceLabel = sticker.is_premium
    ? sticker.price_cents && sticker.price_cents > 0
      ? formatPrice(sticker.price_cents)
      : "VIP"
    : "GRATIS";

  async function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (playing) {
      v.pause();
      setPlaying(false);
      return;
    }
    try {
      v.currentTime = 0;
      v.muted = false;
      await v.play();
      setPlaying(true);
      setPlays((p) => p + 1);
      if (supabase) {
        await supabase.rpc("increment_sticker_play", { target_slug: sticker.slug });
      }
    } catch {
      setPlaying(false);
    }
  }

  async function handleShare() {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: sticker.title, url });
        return;
      } catch {
        // fallback clipboard
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="grid gap-8 md:grid-cols-2 items-start">
      <div className="relative aspect-square w-full overflow-hidden rounded-3xl border border-white/10 bg-black">
        <video
          ref={videoRef}
          src={previewUrl}
          poster={thumbUrl || undefined}
          playsInline
          onEnded={() => setPlaying(false)}
          onClick={togglePlay}
          className="h-full w-full cursor-pointer object-contain"
        />
        <button
          type="button"
          onClick={togglePlay}
          className="absolute bottom-4 right-4 flex items-center gap-2 rounded-full bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-black shadow-lg hover:bg-[#1fc25c] transition"
        >
          {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          {playing ? "Pausar" : "Escuchar"}
        </button>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="inline-block rounded-full border border-white/15 bg-white/5 px-3 py-0.5 text-xs font-medium text-zinc-200 capitalize">
              {sticker.category} · {Number(sticker.duration_sec).toFixed(1)}s
            </span>
            {sticker.is_premium ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-0.5 text-xs font-bold text-white">
                <Crown className="h-3.5 w-3.5" /> {priceLabel}
              </span>
            ) : (
              <span className="inline-block rounded-full bg-[#25D366] px-3 py-0.5 text-xs font-bold text-black">
                GRATIS
              </span>
            )}
          </div>
          <h1 className="text-3xl font-extrabold text-white">{sticker.title}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Pack: <strong className="text-zinc-200">{sticker.pack_name}</strong> · Autor:{" "}
            <strong className="text-zinc-200">{sticker.publisher}</strong>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(sticker.tags || []).map((tag) => (
            <span key={tag} className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-zinc-300">
              #{tag}
            </span>
          ))}
        </div>

        <div className="space-y-3">
          {sticker.is_premium && hasCheckout && (
            <a
              href={sticker.checkout_url!}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-violet-500 transition shadow-lg shadow-violet-600/25"
            >
              <Lock className="h-4 w-4" />
              Desbloquear Sticker VIP ({priceLabel})
            </a>
          )}

          <button
            type="button"
            onClick={() => toggleFavorite(sticker.id)}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-bold transition ${
              isFav
                ? "border border-rose-500/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30"
                : "bg-[#25D366] text-black hover:bg-[#1fc25c] shadow-lg shadow-[#25D366]/20"
            }`}
          >
            <Heart className={`h-5 w-5 ${isFav ? "fill-current text-rose-400" : ""}`} />
            {isFav ? "En tus Favoritos ❤️" : "Guardar en mis Favoritos"}
          </button>

          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/favoritos"
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition"
            >
              <Puzzle className="h-4 w-4 text-[#25D366]" />
              Mis Favoritos
            </Link>

            <button
              type="button"
              onClick={handleShare}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/10 transition"
            >
              {copied ? <Check className="h-4 w-4 text-[#25D366]" /> : <Share2 className="h-4 w-4" />}
              {copied ? "Copiado" : "Compartir"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4 text-xs text-zinc-300 space-y-2">
          <p className="font-semibold text-white">Cómo enviarlo en WhatsApp:</p>
          <p>1. Inicia sesión con Google y pulsa <strong>Guardar en mis Favoritos</strong>.</p>
          <p>2. Conecta tu cuenta en <Link href="/favoritos" className="underline text-[#25D366]">Mis Favoritos</Link> con la extensión de Chrome.</p>
          <p>3. Abre <strong>WhatsApp Web</strong> y usa la extensión para elegir a qué contacto enviarlo.</p>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-4 text-xs text-zinc-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Resolución / Duración</span>
            <span className="text-zinc-200">{sticker.width}×{sticker.height} px · {Number(sticker.duration_sec).toFixed(1)}s</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Reproducciones</span>
            <span className="text-zinc-200">{plays}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
