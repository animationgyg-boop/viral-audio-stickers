"use client";

import { useRef, useState } from "react";
import { Download, Play, Pause, FileAudio, Image as ImageIcon, Film } from "lucide-react";
import { supabase, type Sticker } from "@/lib/supabase";

interface Props {
  sticker: Sticker;
  previewUrl: string;
  thumbUrl: string;
  clipUrl: string;
  webpUrl: string;
  oggUrl: string;
}

export function StickerDetailPlayer({
  sticker,
  previewUrl,
  thumbUrl,
  clipUrl,
  webpUrl,
  oggUrl,
}: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [playing, setPlaying] = useState(false);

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
      if (supabase) {
        await supabase.rpc("increment_sticker_play", { target_slug: sticker.slug });
      }
    } catch {
      setPlaying(false);
    }
  }

  async function trackDownload() {
    if (supabase) {
      await supabase.rpc("increment_sticker_download", { target_slug: sticker.slug });
    }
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
          <span className="inline-block rounded-full border border-[#25D366]/30 bg-[#25D366]/10 px-3 py-0.5 text-xs font-medium text-[#25D366] mb-3">
            {sticker.category} · {Number(sticker.duration_sec).toFixed(1)}s
          </span>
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
          <a
            href={clipUrl}
            download={`${sticker.slug}-whatsapp-clip.mp4`}
            onClick={trackDownload}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 py-3 text-sm font-bold text-black hover:bg-[#1fc25c] transition shadow-lg shadow-[#25D366]/20"
          >
            <Film className="h-4 w-4" />
            Descargar Clip MP4 (listo para WhatsApp Web)
          </a>

          <div className="grid grid-cols-2 gap-3">
            <a
              href={webpUrl}
              download={`${sticker.slug}.webp`}
              onClick={trackDownload}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/10 transition"
            >
              <ImageIcon className="h-4 w-4 text-[#25D366]" />
              Sticker WebP ({Math.round(sticker.webp_bytes / 1024)} KB)
            </a>
            <a
              href={oggUrl}
              download={`${sticker.slug}.ogg`}
              onClick={trackDownload}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/10 transition"
            >
              <FileAudio className="h-4 w-4 text-violet-400" />
              Audio OGG ({Math.round(sticker.ogg_bytes / 1024)} KB)
            </a>
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-4 text-xs text-zinc-400 space-y-1">
          <div className="flex items-center justify-between">
            <span>Resolución / FPS</span>
            <span className="text-zinc-200">{sticker.width}×{sticker.height} px · {sticker.fps} fps</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Reproducciones / Descargas</span>
            <span className="text-zinc-200">{sticker.plays_count} / {sticker.downloads_count}</span>
          </div>
          <div className="flex items-center justify-between">
            <span>Hash audio (sound-sha256)</span>
            <span className="font-mono text-[10px] text-zinc-300 truncate max-w-[200px]">
              {sticker.sound_sha256}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
