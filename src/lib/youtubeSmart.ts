import { execFileSync } from "node:child_process";

export interface SmartMoment {
  label: string;
  startSec: number;
  endSec: number;
  source: "timestamp" | "heatmap" | "audio" | "default";
  score: number;
}

export interface YoutubeHeatmapPoint {
  start_time: number;
  end_time: number;
  value: number;
}

export type MediaPlatform = "youtube" | "tiktok";

export function detectPlatform(rawUrl: string): MediaPlatform | null {
  try {
    const u = new URL(rawUrl.trim());
    const host = u.hostname.toLowerCase();
    if (
      host === "youtu.be" ||
      host === "youtube.com" ||
      host === "www.youtube.com" ||
      host === "m.youtube.com" ||
      host === "music.youtube.com"
    ) {
      return "youtube";
    }
    if (
      host === "tiktok.com" ||
      host === "www.tiktok.com" ||
      host === "vm.tiktok.com" ||
      host === "vt.tiktok.com" ||
      host === "m.tiktok.com"
    ) {
      return "tiktok";
    }
    return null;
  } catch {
    return null;
  }
}

export function isValidYoutubeUrl(rawUrl: string): boolean {
  return detectPlatform(rawUrl) === "youtube";
}

export function isSupportedMediaUrl(rawUrl: string): boolean {
  return detectPlatform(rawUrl) !== null;
}

export function parseYoutubeTimestamp(rawUrl: string): number | null {
  try {
    const u = new URL(rawUrl.trim());
    const t = u.searchParams.get("t") || u.searchParams.get("start");
    if (!t) return null;
    if (/^\d+$/.test(t)) return Math.max(0, Number(t));
    const m = t.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
    if (!m) return null;
    const h = Number(m[1] || 0);
    const min = Number(m[2] || 0);
    const s = Number(m[3] || 0);
    const total = h * 3600 + min * 60 + s;
    return Number.isFinite(total) && total > 0 ? total : null;
  } catch {
    return null;
  }
}

export function cleanStickerTitle(rawTitle: string): string {
  return (
    String(rawTitle || "Sticker Viral")
      .replace(/#(shorts?|fyp|parati|foryou|foryoupage|viral|tiktok|humor|memes?)\b/gi, "")
      .replace(/\[(official|hd|4k|lyric|audio|video|subtitulado|español).*?\]/gi, "")
      .replace(/\((official|hd|4k|lyric|audio|video|subtitulado|español).*?\)/gi, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80) || "Sticker Viral"
  );
}

const CATEGORY_KEYWORDS: Array<{ category: string; words: string[] }> = [
  {
    category: "familia-peluche",
    words: [
      "peluche",
      "p.luche",
      "p luche",
      "ludovico",
      "federica",
      "bibi",
      "excelsa",
      "junior",
      "ludoviquito",
      "ciudad peluche",
      "derbez",
    ],
  },
  {
    category: "risas",
    words: ["risa", "risas", "laugh", "carcajada", "cague", "chiste", "broma", "gracioso", "comedia", "comedy", "jajaja", "lmao"],
  },
  {
    category: "anime",
    words: ["anime", "otaku", "naruto", "goku", "dragon ball", "one piece", "jujutsu", "kimetsu", "waifu", "senpai", "yamete", "manga"],
  },
  {
    category: "gaming",
    words: ["gaming", "gamer", "minecraft", "fortnite", "free fire", "valorant", "gta", "roblox", "twitch", "streamer", "ibai", "elrubius", "play"],
  },
  {
    category: "futbol",
    words: ["futbol", "fútbol", "gol", "messi", "ronaldo", "cristiano", "fifa", "champions", "soccer", "copa", "penal", "relato", "liga mx"],
  },
  {
    category: "musica",
    words: ["musica", "música", "cancion", "canción", "remix", "beat", "rap", "reggaeton", "trap", "phonk", "cumbia", "coro", "song", "music"],
  },
  {
    category: "memes",
    words: ["meme", "memes", "shitpost", "plantilla", "cursed", "xd", "brainrot", "sigma", "troll", "pov", "sus"],
  },
];

export function classifyStickerMetadata(meta: {
  title?: string;
  description?: string;
  tags?: string[];
  categories?: string[];
  channel?: string;
}): { suggestedCategory: string; suggestedTags: string[] } {
  const haystack = [
    meta.title || "",
    meta.description || "",
    (meta.tags || []).join(" "),
    (meta.categories || []).join(" "),
    meta.channel || "",
  ]
    .join(" ")
    .toLowerCase();

  let bestCat = "viral";
  let bestHits = 0;

  for (const rule of CATEGORY_KEYWORDS) {
    let hits = 0;
    for (const w of rule.words) {
      if (haystack.includes(w)) hits++;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestCat = rule.category;
    }
  }

  const rawTags = Array.isArray(meta.tags) ? meta.tags : [];
  const cleanedTags = rawTags
    .map((t) =>
      String(t)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "")
    )
    .filter(
      (t) =>
        t.length >= 2 &&
        t.length <= 18 &&
        !["shorts", "youtube", "tiktok", "fyp", "parati", "foryou"].includes(t)
    );

  const uniqueTags = Array.from(new Set([bestCat, "viral", ...cleanedTags])).slice(0, 5);
  return { suggestedCategory: bestCat, suggestedTags: uniqueTags };
}

export function detectHeatmapMoments(
  heatmap: YoutubeHeatmapPoint[] | undefined,
  totalDuration: number,
  windowSec = 4
): SmartMoment[] {
  if (!Array.isArray(heatmap) || heatmap.length === 0 || totalDuration <= 0) return [];
  const sorted = [...heatmap]
    .filter((p) => Number.isFinite(p.start_time) && Number.isFinite(p.value))
    .sort((a, b) => b.value - a.value);

  const picked: SmartMoment[] = [];
  for (const pt of sorted) {
    const start = Math.max(0, Math.min(Math.max(0, totalDuration - windowSec), pt.start_time - 0.5));
    const end = Math.min(totalDuration, start + windowSec);
    const overlaps = picked.some((m) => Math.abs(m.startSec - start) < windowSec * 0.9);
    if (overlaps) continue;
    picked.push({
      label: picked.length === 0 ? "🔥 Más repetido" : `🔥 Pico #${picked.length + 1}`,
      startSec: Number(start.toFixed(2)),
      endSec: Number(end.toFixed(2)),
      source: "heatmap",
      score: Number(pt.value.toFixed(3)),
    });
    if (picked.length >= 3) break;
  }
  return picked;
}

export function detectAudioEnergyMoments(
  filePath: string,
  clipDuration: number,
  windowSec = 4
): SmartMoment[] {
  if (clipDuration <= 0) return [];
  try {
    const stderr = execFileSync(
      "ffmpeg",
      [
        "-hide_banner",
        "-i",
        filePath,
        "-vn",
        "-af",
        "asetnsamples=n=24000:p=0,astats=metadata=1:reset=1",
        "-f",
        "null",
        "-",
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 4 * 1024 * 1024 }
    );
    return parseFfmpegAstats(stderr, clipDuration, windowSec);
  } catch (err) {
    const stderr = (err as { stderr?: string })?.stderr || "";
    if (stderr) return parseFfmpegAstats(stderr, clipDuration, windowSec);
    return [];
  }
}

function parseFfmpegAstats(output: string, clipDuration: number, windowSec: number): SmartMoment[] {
  const regex = /RMS level dB:\s*(-?\d+(?:\.\d+)?|-inf)/gi;
  const levels: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(output)) !== null) {
    const val = match[1] === "-inf" ? -90 : Number(match[1]);
    levels.push(Number.isFinite(val) ? val : -90);
  }
  if (levels.length === 0) return [];

  const stepSec = 0.5;
  const indexed = levels.map((db, idx) => ({ db, timeSec: idx * stepSec })).sort((a, b) => b.db - a.db);
  const picked: SmartMoment[] = [];
  for (const item of indexed) {
    const start = Math.max(0, Math.min(Math.max(0, clipDuration - windowSec), item.timeSec - 0.8));
    const end = Math.min(clipDuration, start + windowSec);
    if (picked.some((m) => Math.abs(m.startSec - start) < windowSec * 0.85)) continue;
    picked.push({
      label: picked.length === 0 ? "🔊 Pico de audio" : `🔊 Sonido #${picked.length + 1}`,
      startSec: Number(start.toFixed(2)),
      endSec: Number(end.toFixed(2)),
      source: "audio",
      score: Number(item.db.toFixed(1)),
    });
    if (picked.length >= 2) break;
  }
  return picked;
}
