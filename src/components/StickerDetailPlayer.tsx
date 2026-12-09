"use client";

import { useRef, useState } from "react";
import { Play, Pause, MessageCircle, Lock, Crown, Share2, Check, Heart } from "lucide-react";
import {
  formatPrice,
  getWhatsAppDeliveryUrl,
  supabase,
  type Sticker,
} from "@/lib/supabase";
import { useAuthFavorites } from "./AuthFavoritesProvider";
import { WhatsAppAddModal } from "./WhatsAppAddModal";

interface Props {
  sticker: Sticker;
  previewUrl: string;
  thumbUrl: string;
}

export function StickerDetailPlayer({ sticker, previewUrl, thumbUrl }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const { favoriteIds, toggleFavorite } = useAuthFavorites();
  const [playing, setPlaying] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [plays, setPlays] = useState(sticker.plays_count || 0);
  const [downloads, setDownloads] = useState(sticker.downloads_count || 0);

  const isFav = favoriteIds.has(sticker.id);
  const whatsappUrl = getWhatsAppDeliveryUrl(sticker);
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

  async function trackAction() {
    setDownloads((d) => d + 1);
    if (supabase) {
      await supabase.rpc("increment_sticker_download", { target_slug: sticker.slug });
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
    <>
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
            {sticker.is_premium ? (
              hasCheckout || whatsappUrl ? (
                <a
                  href={hasCheckout ? sticker.checkout_url! : whatsappUrl!}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={trackAction}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-violet-500 transition shadow-lg shadow-violet-600/25"
                >
                  <Lock className="h-4 w-4" />
                  {hasCheckout
                    ? `Comprar y recibir en WhatsApp (${priceLabel})`
                    : `Solicitar acceso VIP por WhatsApp (${priceLabel})`}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3.5 text-sm font-bold text-white hover:bg-violet-500 transition shadow-lg shadow-violet-600/25"
                >
                  <Lock className="h-4 w-4" />
                  Solicitar acceso VIP ({priceLabel})
                </button>
              )
            ) : whatsappUrl ? (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackAction}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-black hover:bg-[#1fc25c] transition shadow-lg shadow-[#25D366]/20"
              >
                <MessageCircle className="h-5 w-5" />
                Añadir a mi WhatsApp (Gratis)
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3.5 text-sm font-bold text-black hover:bg-[#1fc25c] transition shadow-lg shadow-[#25D366]/20"
              >
                <MessageCircle className="h-5 w-5" />
                Añadir a mi WhatsApp (Gratis)
              </button>
            )}

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => toggleFavorite(sticker.id)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  isFav
                    ? "border-rose-500/50 bg-rose-500/20 text-rose-200"
                    : "border-white/15 bg-white/5 text-white hover:bg-white/10"
                }`}
              >
                <Heart className={`h-4 w-4 ${isFav ? "fill-current text-rose-400" : ""}`} />
                {isFav ? "En Favoritos" : "Guardar Favorito"}
              </button>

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
            <p className="font-semibold text-white">Cómo guardarlo e insertarlo:</p>
            <p>1. Pulsa <strong>Guardar Favorito</strong> (con tu cuenta de Google) para tenerlo en tu lista personal.</p>
            <p>2. En WhatsApp Web con la extensión (Fase 2) podrás enviar tus favoritos al contacto que elijas.</p>
            <p>3. O pulsa <strong>Añadir a mi WhatsApp</strong> para abrirlo desde tu celular y guardarlo en Favoritos.</p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-4 text-xs text-zinc-400 space-y-1">
            <div className="flex items-center justify-between">
              <span>Resolución / Duración</span>
              <span className="text-zinc-200">{sticker.width}×{sticker.height} px · {Number(sticker.duration_sec).toFixed(1)}s</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Reproducciones / Clics a WhatsApp</span>
              <span className="text-zinc-200">{plays} / {downloads}</span>
            </div>
          </div>
        </div>
      </div>

      <WhatsAppAddModal
        sticker={sticker}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onTrackAction={trackAction}
      />
    </>
  );
}
