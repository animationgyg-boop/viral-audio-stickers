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
  price_cents?: number;
  whatsapp_delivery_url?: string | null;
  checkout_url?: string | null;
  is_published: boolean;
  plays_count: number;
  downloads_count: number;
  created_at: string;
}

export interface PackWithStickers {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  cover_thumb_path: string | null;
  is_premium: boolean;
  price_cents: number;
  is_published: boolean;
  created_at: string;
  stickers: Sticker[];
}

export const STICKER_CATEGORIES = [
  { id: "viral", label: "Virales" },
  { id: "memes", label: "Memes" },
  { id: "risas", label: "Risas" },
  { id: "anime", label: "Anime" },
  { id: "gaming", label: "Gaming" },
  { id: "futbol", label: "Fútbol" },
  { id: "musica", label: "Música" },
] as const;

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

export function formatPrice(priceCents?: number | null): string {
  const cents = Number(priceCents || 0);
  if (cents <= 0) return "Gratis";
  return `$${(cents / 100).toFixed(2)} USD`;
}

function isRealChannelUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim().replace(/\/+$/, "").toLowerCase();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (trimmed === "https://whatsapp.com" || trimmed === "https://www.whatsapp.com") return false;
  if (trimmed.endsWith("/your-channel")) return false;
  return true;
}

export function hasConfiguredWhatsAppTarget(sticker: Sticker): boolean {
  if (sticker.whatsapp_delivery_url && /^https?:\/\//i.test(sticker.whatsapp_delivery_url.trim())) {
    return true;
  }
  const waNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");
  if (waNumber) return true;
  return isRealChannelUrl(process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL);
}

export function getWhatsAppDeliveryUrl(sticker: Sticker): string | null {
  if (sticker.whatsapp_delivery_url && /^https?:\/\//i.test(sticker.whatsapp_delivery_url.trim())) {
    return sticker.whatsapp_delivery_url.trim();
  }
  const waNumber = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "").replace(/[^0-9]/g, "");
  if (waNumber) {
    const text = encodeURIComponent(
      `Hola! Quiero recibir el sticker con audio "${sticker.title}" (código: ${sticker.slug})`
    );
    return `https://wa.me/${waNumber}?text=${text}`;
  }
  const channelUrl = process.env.NEXT_PUBLIC_WHATSAPP_CHANNEL_URL || "";
  if (isRealChannelUrl(channelUrl)) {
    return channelUrl.trim();
  }
  return null;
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

export async function fetchPublishedPacks(): Promise<PackWithStickers[]> {
  if (!supabase) return [];
  const [{ data: packs }, { data: links }, { data: stickers }] = await Promise.all([
    supabase
      .from("packs")
      .select("*")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(30),
    supabase.from("pack_stickers").select("pack_id, sticker_id, position").order("position", { ascending: true }),
    supabase.from("stickers").select("*").eq("is_published", true),
  ]);

  if (!packs || packs.length === 0) return [];
  const stickerMap = new Map<string, Sticker>(((stickers as Sticker[]) || []).map((s) => [s.id, s]));
  const packStickerIds = new Map<string, string[]>();
  for (const l of links || []) {
    const arr = packStickerIds.get(l.pack_id) || [];
    arr.push(l.sticker_id);
    packStickerIds.set(l.pack_id, arr);
  }

  return packs.map((p) => ({
    ...p,
    stickers: (packStickerIds.get(p.id) || [])
      .map((sid) => stickerMap.get(sid))
      .filter((s): s is Sticker => Boolean(s)),
  }));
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
