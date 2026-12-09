import { createClient } from "@supabase/supabase-js";

export interface Sticker {
  id: string;
  slug: string;
  title: string;
  tags: string[];
  category: string;
  pack_name: string;
  publisher: string;
  duration_sec: number;
  width: number;
  height: number;
  fps: number;
  webp_bytes: number;
  ogg_bytes: number;
  sound_sha256: string;
  webp_path: string;
  ogg_path: string;
  thumb_path: string;
  preview_mp4_path: string;
  extension_clip_path: string;
  is_premium: boolean;
  is_published: boolean;
  plays_count: number;
  downloads_count: number;
  created_at: string;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export function getPublicMediaUrl(storagePath: string): string {
  if (!storagePath) return "";
  if (/^https?:\/\//i.test(storagePath)) return storagePath;
  if (!supabaseUrl) return "";
  const clean = storagePath.replace(/^\/+/, "");
  return `${supabaseUrl.replace(/\/+$/, "")}/storage/v1/object/public/stickers-media/${clean}`;
}

export async function fetchPublishedStickers(): Promise<{
  stickers: Sticker[];
  fromSupabase: boolean;
  errorMessage?: string;
}> {
  if (!supabase) {
    return {
      stickers: [],
      fromSupabase: false,
      errorMessage: "Faltan variables de entorno de Supabase.",
    };
  }

  const { data, error } = await supabase
    .from("stickers")
    .select("*")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(120);

  if (error) {
    return {
      stickers: [],
      fromSupabase: false,
      errorMessage: error.message,
    };
  }

  return {
    stickers: (data as Sticker[]) || [],
    fromSupabase: true,
  };
}

export async function fetchStickerBySlug(slug: string): Promise<Sticker | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("stickers")
    .select("*")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();

  if (error || !data) return null;
  return data as Sticker;
}
