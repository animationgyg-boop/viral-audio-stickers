"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Play, Pause, Volume2, Crown, ArrowUpRight, MessageCircle, Lock, Heart } from "lucide-react";
import {
  formatPrice,
  getPublicMediaUrl,
  getWhatsAppDeliveryUrl,
  supabase,
  type Sticker,
} from "@/lib/supabase";
import { useAuthFavorites } from "./AuthFavoritesProvider";
import { WhatsAppAddModal } from "./WhatsAppAddModal";

interface StickerCardProps {
  sticker: Sticker;
  isDemo?: boolean;
}

export function StickerCard({ sticker, isDemo = false }: StickerCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { favoriteIds, toggleFavorite } = useAuthFavorites();
  const [playing, setPlaying] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [plays, setPlays] = useState(sticker.plays_count || 0);
  const [downloads, setDownloads] = useState(sticker.downloads_count || 0);

  const isFav = favoriteIds.has(sticker.id);
  const previewUrl = getPublicMediaUrl(sticker.preview_mp4_path);
  const thumbUrl = getPublicMediaUrl(sticker.thumb_path);
  const whatsappUrl = getWhatsAppDeliveryUrl(sticker);
  const hasCheckout = Boolean(sticker.checkout_url && /^https?:\/\//i.test(sticker.checkout_url));
  const priceLabel = sticker.is_premium
    ? sticker.price_cents && sticker.price_cents > 0
      ? formatPrice(sticker.price_cents)
      : "VIP"
    : "Gratis";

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
      if (!isDemo && supabase) {
        await supabase.rpc("increment_sticker_play", { target_slug: sticker.slug });
      }
    } catch {
      setPlaying(false);
    }
  }

  async function trackAction() {
    setDownloads((d) => d + 1);
    if (!isDemo && supabase) {
      await supabase.rpc("increment_sticker_download", { target_slug: sticker.slug });
    }
  }

  return (
    <>
      <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/70 transition hover:border-[#25D366]/50 hover:bg-zinc-900">
        <div className="relative aspect-square w-full overflow-hidden bg-black/70">
          {previewUrl ? (
            <video
              ref={videoRef}
              src={previewUrl}
              poster={thumbUrl || undefined}
              playsInline
              loop={false}
              onEnded={() => setPlaying(false)}
              onClick={togglePlay}
              className="h-full w-full cursor-pointer object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-zinc-500">
              <Volume2 className="h-12 w-12" />
            </div>
          )}

          <button
            type="button"
            onClick={() => toggleFavorite(sticker.id)}
            aria-label={isFav ? `Quitar ${sticker.title} de favoritos` : `Guardar ${sticker.title} en favoritos`}
            title={isFav ? "En tus favoritos" : "Guardar en favoritos (requiere Google)"}
            className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-sm transition ${
              isFav
                ? "bg-rose-500 text-white shadow-lg shadow-rose-500/30"
                : "bg-black/65 text-zinc-300 hover:bg-black/85 hover:text-rose-400"
            }`}
          >
            <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
          </button>

          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? `Pausar ${sticker.title}` : `Escuchar ${sticker.title}`}
            className="absolute bottom-3 right-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-black shadow-lg transition hover:scale-105"
          >
            {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current ml-0.5" />}
          </button>

          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <span className="rounded-full bg-black/75 px-2 py-0.5 text-[11px] font-medium text-zinc-200 backdrop-blur-sm">
              {Number(sticker.duration_sec).toFixed(1)}s
            </span>
            {sticker.is_premium ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/95 px-2.5 py-0.5 text-[11px] font-bold text-white shadow">
                <Crown className="h-3 w-3" /> {priceLabel}
              </span>
            ) : (
              <span className="rounded-full bg-[#25D366]/90 px-2.5 py-0.5 text-[11px] font-bold text-black shadow">
                GRATIS
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-between p-4 gap-3">
          <div>
            <div className="flex items-start justify-between gap-2">
              <Link
                href={`/sticker/${sticker.slug}`}
                className="line-clamp-1 text-sm font-semibold text-white hover:text-[#25D366] transition"
              >
                {sticker.title}
              </Link>
              <Link
                href={`/sticker/${sticker.slug}`}
                className="text-zinc-400 hover:text-white"
                title="Ver detalle del sticker"
              >
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1">
              <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] font-medium text-zinc-200 capitalize">
                {sticker.category || "viral"}
              </span>
              {(sticker.tags || []).slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-zinc-400"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/5 pt-3 text-xs text-zinc-400">
            <span>
              ▶ {plays} · 📲 {downloads}
            </span>

            {sticker.is_premium ? (
              hasCheckout ? (
                <a
                  href={sticker.checkout_url!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={trackAction}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500 transition"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Desbloquear {priceLabel}
                </a>
              ) : (
                <Link
                  href={`/sticker/${sticker.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 font-semibold text-white hover:bg-violet-500 transition"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Ver VIP
                </Link>
              )
            ) : whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackAction}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 font-semibold text-black hover:bg-[#1fc25c] transition"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Añadir a WhatsApp
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 font-semibold text-black hover:bg-[#1fc25c] transition"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Añadir a WhatsApp
              </button>
            )}
          </div>
        </div>
      </article>

      <WhatsAppAddModal
        sticker={sticker}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onTrackAction={trackAction}
      />
    </>
  );
}
