"use client";

import Link from "next/link";
import { X, MessageCircle, Download, Settings, Smartphone } from "lucide-react";
import { getPublicMediaUrl, type Sticker } from "@/lib/supabase";

interface WhatsAppAddModalProps {
  sticker: Sticker;
  open: boolean;
  onClose: () => void;
  onTrackAction?: () => void;
}

export function WhatsAppAddModal({
  sticker,
  open,
  onClose,
  onTrackAction,
}: WhatsAppAddModalProps) {
  if (!open) return null;

  const previewUrl = getPublicMediaUrl(sticker.preview_mp4_path);
  const webpUrl = getPublicMediaUrl(sticker.webp_path);
  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/sticker/${sticker.slug}`
      : `/sticker/${sticker.slug}`;
  const sendToSelfUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `Mira este sticker con audio "${sticker.title}": ${shareUrl}`
  )}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-900 p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#25D366]/15 text-[#25D366]">
              <Smartphone className="h-5 w-5" />
            </span>
            <div>
              <h2 id="wa-modal-title" className="text-base font-bold text-white">
                Cómo recibir &quot;{sticker.title}&quot; en WhatsApp
              </h2>
              <p className="text-xs text-zinc-400">
                WhatsApp no permite insertar stickers con audio directo desde un navegador web.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <ol className="space-y-2 rounded-2xl border border-white/10 bg-black/40 p-4 text-xs text-zinc-300">
          <li>
            <strong className="text-[#25D366]">1.</strong> Abre el chat o canal oficial donde se publicó este sticker con sonido.
          </li>
          <li>
            <strong className="text-[#25D366]">2.</strong> Toca y mantén presionado el sticker dentro de WhatsApp.
          </li>
          <li>
            <strong className="text-[#25D366]">3.</strong> Selecciona <strong>Añadir a favoritos</strong> para usarlo en cualquier conversación.
          </li>
        </ol>

        <div className="space-y-2.5">
          <a
            href={sendToSelfUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onTrackAction}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-black hover:bg-[#1fc25c] transition"
          >
            <MessageCircle className="h-4 w-4" />
            Enviar enlace a mi WhatsApp
          </a>

          <div className="grid grid-cols-2 gap-2">
            {previewUrl && (
              <a
                href={previewUrl}
                download={`${sticker.slug}-preview.mp4`}
                onClick={onTrackAction}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Video MP4
              </a>
            )}
            {webpUrl && (
              <a
                href={webpUrl}
                download={`${sticker.slug}.webp`}
                onClick={onTrackAction}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 transition"
              >
                <Download className="h-3.5 w-3.5" />
                Sticker WebP
              </a>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200 space-y-1">
          <div className="flex items-center gap-1.5 font-semibold">
            <Settings className="h-3.5 w-3.5" />
            Nota para el administrador:
          </div>
          <p>
            Aún no hay un enlace de Canal o número configurado. Pega el <strong>Enlace de WhatsApp</strong> de este sticker en{" "}
            <Link href="/admin" className="underline font-semibold text-white">
              /admin
            </Link>{" "}
            o configura <code className="text-white">NEXT_PUBLIC_WHATSAPP_NUMBER</code> /{" "}
            <code className="text-white">NEXT_PUBLIC_WHATSAPP_CHANNEL_URL</code> en <code className="text-white">.env.local</code>.
          </p>
        </div>
      </div>
    </div>
  );
}
