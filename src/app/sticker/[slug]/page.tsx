import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { fetchStickerBySlug, getPublicMediaUrl } from "@/lib/supabase";
import { StickerDetailPlayer } from "@/components/StickerDetailPlayer";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const sticker = await fetchStickerBySlug(slug);
  if (!sticker) {
    return { title: "Sticker no encontrado | AudioStickers.lat" };
  }
  return {
    title: `${sticker.title} — Sticker con Audio para WhatsApp`,
    description: `Escucha y descarga el sticker con sonido "${sticker.title}" (${sticker.tags.join(", ")}) listo para WhatsApp.`,
  };
}

export default async function StickerPage({ params }: PageProps) {
  const { slug } = await params;
  const sticker = await fetchStickerBySlug(slug);
  if (!sticker) notFound();

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white transition"
      >
        <ArrowLeft className="h-4 w-4" />
        Volver al catálogo
      </Link>

      <StickerDetailPlayer
        sticker={sticker}
        previewUrl={getPublicMediaUrl(sticker.preview_mp4_path)}
        thumbUrl={getPublicMediaUrl(sticker.thumb_path)}
        clipUrl={getPublicMediaUrl(sticker.extension_clip_path)}
        webpUrl={getPublicMediaUrl(sticker.webp_path)}
        oggUrl={getPublicMediaUrl(sticker.ogg_path)}
      />
    </div>
  );
}
