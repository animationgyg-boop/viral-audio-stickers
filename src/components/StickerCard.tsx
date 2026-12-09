"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Download, Play, Pause, Volume2, Crown, ArrowUpRight } from "lucide-react";
import { getPublicMediaUrl, supabase, type Sticker } from "@/lib/supabase";

interface StickerCardProps {
  sticker: Sticker;
  isDemo?: boolean;
}

export function StickerCard({ sticker, isDemo = false }: StickerCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [plays, setPlays] = useState(sticker.plays_count || 0);
  const [downloads, setDownloads] = useState(sticker.downloads_count || 0);

  const previewUrl = getPublicMediaUrl(sticker.preview_mp4_path);
  const thumbUrl = getPublicMediaUrl(sticker.thumb_path);
  const clipUrl = getPublicMediaUrl(sticker.extension_clip_path);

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

  async function handleDownload() {
    setDownloads((d) => d + 1);
    if (!isDemo && supabase) {
      await supabase.rpc("increment_sticker_download", { target_slug: sticker.slug });
    }
  }

  return (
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
          {sticker.is_premium && (
            <span className="inline-flex items-center gap-1 rounded-full bg-violet-600/90 px-2 py-0.5 text-[11px] font-semibold text-white">
              <Crown className="h-3 w-3" /> VIP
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
              title="Ver página del sticker"
            >
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-1.5 flex flex-wrap gap-1">
            {(sticker.tags || []).slice(0, 3).map((tag) => (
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
            ▶ {plays} · ⬇ {downloads}
          </span>
          {clipUrl ? (
            <a
              href={clipUrl}
              download={`${sticker.slug}-whatsapp-clip.mp4`}
              onClick={handleDownload}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-medium text-white hover:bg-[#25D366] hover:text-black transition"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar
            </a>
          ) : (
            <Link
              href={`/sticker/${sticker.slug}`}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-medium text-white hover:bg-white/20 transition"
            >
              Ver detalle
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
