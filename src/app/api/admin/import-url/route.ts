import { NextRequest, NextResponse } from "next/server";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { getAdminCorsHeaders, verifyAdminRequest } from "@/lib/adminAuth";
import {
  classifyStickerMetadata,
  cleanStickerTitle,
  detectAudioEnergyMoments,
  detectHeatmapMoments,
  detectPlatform,
  parseYoutubeTimestamp,
  type YoutubeHeatmapPoint,
} from "@/lib/youtubeSmart";

const TMP_DIR = path.join(process.cwd(), "tmp-youtube");
const ALLOWED_DRAFT_FILES: Record<string, string> = {
  "preview.mp4": "video/mp4",
  "thumb.webp": "image/webp",
  "sticker.webp": "image/webp",
  "audio.ogg": "audio/ogg",
  "source.mp4": "video/mp4",
};

function findYtDlpBinary(): string | null {
  const venvWin = path.join(process.cwd(), ".venv", "Scripts", "yt-dlp.exe");
  if (fs.existsSync(venvWin)) return venvWin;
  const venvUnix = path.join(process.cwd(), ".venv", "bin", "yt-dlp");
  if (fs.existsSync(venvUnix)) return venvUnix;
  try {
    execFileSync("yt-dlp", ["--version"], { stdio: "ignore" });
    return "yt-dlp";
  } catch {
    return null;
  }
}

function findCookiesForPlatform(platform: "youtube" | "tiktok"): string | null {
  const name = platform === "tiktok" ? "tiktok-cookies.txt" : "youtube-cookies.txt";
  const p = path.join(process.cwd(), name);
  return fs.existsSync(p) ? p : null;
}

function cleanupOldDrafts() {
  if (!fs.existsSync(TMP_DIR)) return;
  const cutoff = Date.now() - 45 * 60 * 1000;
  for (const name of fs.readdirSync(TMP_DIR)) {
    const p = path.join(TMP_DIR, name);
    try {
      const st = fs.statSync(p);
      if (st.mtimeMs < cutoff) {
        fs.rmSync(p, { recursive: true, force: true });
      }
    } catch {
      // ignore
    }
  }
}

function slugify(text: string): string {
  return (
    String(text || "sticker")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "sticker"
  );
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getAdminCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const { searchParams } = new URL(req.url);
  const draftId = searchParams.get("draft") || "";
  const fileName = searchParams.get("file") || "preview.mp4";

  if (!/^[a-f0-9]{8,24}$/i.test(draftId) || !ALLOWED_DRAFT_FILES[fileName]) {
    return NextResponse.json({ error: "Parámetros de vista previa inválidos." }, { status: 400, headers });
  }

  const draftDir = path.join(TMP_DIR, `draft_${draftId}`);
  const draftMetaPath = path.join(draftDir, "draft.json");
  if (!fs.existsSync(draftMetaPath)) {
    return NextResponse.json({ error: "Borrador no encontrado o expirado." }, { status: 404, headers });
  }

  const draft = JSON.parse(fs.readFileSync(draftMetaPath, "utf8"));
  const filePath = fileName === "source.mp4" ? draft.sourcePath : path.join(draft.outDir, fileName);
  if (!filePath || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Archivo de vista previa no encontrado." }, { status: 404, headers });
  }

  const buf = fs.readFileSync(filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": ALLOWED_DRAFT_FILES[fileName],
      "Content-Length": String(buf.length),
      "Cache-Control": "no-store",
    },
  });
}

async function publishOutDirToSupabase({
  supabase,
  outDir,
  metaInfo,
  title,
  category,
  tags,
  isPremium,
  priceCents,
  checkoutUrl,
}: {
  supabase: NonNullable<Awaited<ReturnType<typeof verifyAdminRequest>> extends infer R ? (R extends { ok: true; supabase: infer S } ? S : never) : never>;
  outDir: string;
  metaInfo: Record<string, unknown>;
  title: string;
  category: string;
  tags: string[];
  isPremium: boolean;
  priceCents: number;
  checkoutUrl: string | null;
}) {
  let slug = slugify(title);
  const { data: existing } = await supabase
    .from("stickers")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existing) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  const uploads = [
    { key: "webp_path", file: "sticker.webp", contentType: "image/webp" },
    { key: "ogg_path", file: "audio.ogg", contentType: "audio/ogg" },
    { key: "thumb_path", file: "thumb.webp", contentType: "image/webp" },
    { key: "preview_mp4_path", file: "preview.mp4", contentType: "video/mp4" },
    { key: "extension_clip_path", file: "extension_clip.mp4", contentType: "video/mp4" },
  ];

  const paths: Record<string, string> = {};
  for (const u of uploads) {
    const remotePath = `${slug}/${u.file}`;
    const bytes = fs.readFileSync(path.join(outDir, u.file));
    const { error: upErr } = await supabase.storage
      .from("stickers-media")
      .upload(remotePath, bytes, { contentType: u.contentType, upsert: true });
    if (upErr) throw new Error(`Storage error (${u.file}): ${upErr.message}`);
    paths[u.key] = remotePath;
  }

  const row = {
    slug,
    title,
    tags,
    category,
    pack_name: String(metaInfo.pack_name || "Viral Audio Stickers"),
    publisher: String(metaInfo.publisher || "AudioStickers.lat"),
    duration_sec: Number(metaInfo.duration_sec || 4),
    width: Number(metaInfo.width || 512),
    height: Number(metaInfo.height || 512),
    fps: Number(metaInfo.fps || 20),
    webp_bytes: Number(metaInfo.webp_bytes || 0),
    ogg_bytes: Number(metaInfo.ogg_bytes || 0),
    sound_sha256: String(metaInfo.sound_sha256 || ""),
    webp_path: paths.webp_path,
    ogg_path: paths.ogg_path,
    thumb_path: paths.thumb_path,
    preview_mp4_path: paths.preview_mp4_path,
    extension_clip_path: paths.extension_clip_path,
    is_premium: isPremium,
    price_cents: priceCents,
    checkout_url: checkoutUrl,
    is_published: true,
  };

  const { data: inserted, error: dbErr } = await supabase
    .from("stickers")
    .insert(row)
    .select()
    .single();

  if (dbErr) throw new Error(dbErr.message);
  return { sticker: inserted, pageUrl: `/sticker/${slug}` };
}

export async function POST(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido." }, { status: 400, headers });
  }

  const mode = String(body.mode || "publish").toLowerCase();

  // --- MODO APPROVE: publicar un borrador ya revisado ---
  if (mode === "approve") {
    const draftId = String(body.draftId || "");
    if (!/^[a-f0-9]{8,24}$/i.test(draftId)) {
      return NextResponse.json({ error: "draftId inválido." }, { status: 400, headers });
    }
    const draftDir = path.join(TMP_DIR, `draft_${draftId}`);
    const draftMetaPath = path.join(draftDir, "draft.json");
    if (!fs.existsSync(draftMetaPath)) {
      return NextResponse.json({ error: "El borrador expiró o ya fue publicado." }, { status: 404, headers });
    }

    try {
      const draft = JSON.parse(fs.readFileSync(draftMetaPath, "utf8"));
      const finalTitle = String(body.title || draft.title || "Sticker Viral").trim();
      const finalCategory = String(body.category || draft.category || "viral").trim().toLowerCase();
      const finalTags = Array.isArray(body.tags)
        ? body.tags.map(String)
        : String(body.tags || "")
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
      const isPremium = body.is_premium !== undefined ? Boolean(body.is_premium) : Boolean(draft.isPremium);
      const priceCents = isPremium
        ? Math.max(0, Math.round(Number(body.price_cents ?? draft.priceCents ?? 0)))
        : 0;
      const checkoutUrl =
        (body.checkout_url !== undefined ? String(body.checkout_url || "") : String(draft.checkoutUrl || "")).trim() ||
        null;

      const { sticker, pageUrl } = await publishOutDirToSupabase({
        supabase: auth.supabase,
        outDir: draft.outDir,
        metaInfo: draft.metaInfo,
        title: finalTitle,
        category: finalCategory,
        tags: finalTags.length > 0 ? finalTags : draft.tags,
        isPremium,
        priceCents,
        checkoutUrl,
      });

      fs.rmSync(draftDir, { recursive: true, force: true });
      return NextResponse.json({ ok: true, sticker, pageUrl }, { headers });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : String(err) },
        { status: 500, headers }
      );
    }
  }

  // --- MODO RETRIM: acortar / re-recortar un borrador existente sin volver a descargar ---
  if (mode === "retrim") {
    const draftId = String(body.draftId || "");
    if (!/^[a-f0-9]{8,24}$/i.test(draftId)) {
      return NextResponse.json({ error: "draftId inválido." }, { status: 400, headers });
    }
    const draftDir = path.join(TMP_DIR, `draft_${draftId}`);
    const draftMetaPath = path.join(draftDir, "draft.json");
    if (!fs.existsSync(draftMetaPath)) {
      return NextResponse.json({ error: "El borrador expiró o no existe." }, { status: 404, headers });
    }

    try {
      const draft = JSON.parse(fs.readFileSync(draftMetaPath, "utf8"));
      if (!draft.sourcePath || !fs.existsSync(draft.sourcePath)) {
        return NextResponse.json({ error: "Video fuente del borrador no disponible." }, { status: 404, headers });
      }

      const maxDur = Number(draft.clipDuration || 45);
      const nextStart = Math.max(0, Math.min(maxDur - 0.3, Number(body.startSec ?? 0)));
      const nextDur = Math.min(8, Math.max(0.4, Math.min(maxDur - nextStart, Number(body.duration ?? 3))));
      const nextCrop = body.crop === "fit" ? "fit" : body.crop === "square" ? "square" : (draft.cropMode || "square");

      const makeScript = path.join(process.cwd(), "scripts", "make_sticker.mjs");
      const outRoot = path.join(draftDir, `out_${Date.now()}`);
      const makeOut = execFileSync(
        process.execPath,
        [
          makeScript,
          "--input",
          draft.sourcePath,
          "--start",
          String(nextStart),
          "--duration",
          String(nextDur),
          "--title",
          String(draft.title || "Sticker Viral"),
          "--tags",
          Array.isArray(draft.tags) ? draft.tags.join(",") : "viral",
          "--crop",
          nextCrop,
          "--out",
          outRoot,
        ],
        { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }
      );

      const parsed = JSON.parse(makeOut);
      draft.outDir = parsed.output_dir;
      draft.metaInfo = parsed.metadata;
      draft.cropMode = nextCrop;
      draft.detectedMoment = {
        label: "✂ Ajustado",
        startSec: Number(nextStart.toFixed(2)),
        durationSec: Number(nextDur.toFixed(2)),
      };
      fs.writeFileSync(draftMetaPath, JSON.stringify(draft, null, 2), "utf8");

      const bust = Date.now();
      return NextResponse.json(
        {
          ok: true,
          draftId,
          durationSec: parsed.metadata.duration_sec,
          webpBytes: parsed.metadata.webp_bytes,
          oggBytes: parsed.metadata.ogg_bytes,
          detectedMoment: draft.detectedMoment,
          previewUrl: `/api/admin/import-url?draft=${draftId}&file=preview.mp4&v=${bust}`,
          thumbUrl: `/api/admin/import-url?draft=${draftId}&file=thumb.webp&v=${bust}`,
        },
        { headers }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : String(err) },
        { status: 500, headers }
      );
    }
  }

  // --- MODO PREVIEW o PUBLISH: descargar de TikTok/YouTube y generar sticker ---
  const ytDlpBin = findYtDlpBinary();
  if (!ytDlpBin) {
    return NextResponse.json(
      {
        error:
          "La importación de TikTok/YouTube requiere ejecutar el servidor local (http://localhost:3000) con yt-dlp en .venv.",
      },
      { status: 501, headers }
    );
  }

  const draftId = crypto.randomBytes(6).toString("hex");
  const workDir = path.join(TMP_DIR, `draft_${draftId}`);

  try {
    const url = String(body.url || "").trim();
    const platform = detectPlatform(url);
    if (!url || !platform) {
      return NextResponse.json(
        { error: "Enlace no soportado. Usa enlaces de TikTok o YouTube / Shorts." },
        { status: 400, headers }
      );
    }

    const requestedCategory = String(body.category || "auto").trim().toLowerCase();
    const isPremium = Boolean(body.is_premium);
    const priceCents = isPremium ? Math.max(0, Math.round(Number(body.price_cents || 0))) : 0;
    const checkoutUrl = String(body.checkout_url || "").trim() || null;
    const cropMode = body.crop === "fit" ? "fit" : "square";
    const targetDuration = Math.min(8, Math.max(1.5, Number(body.duration || 4)));

    cleanupOldDrafts();
    fs.mkdirSync(workDir, { recursive: true });
    const cookiesPath = findCookiesForPlatform(platform);
    const cookieArgs = cookiesPath ? ["--cookies", cookiesPath] : [];

    const rawInfo = execFileSync(
      ytDlpBin,
      [...cookieArgs, "--dump-single-json", "--no-playlist", "--no-warnings", url],
      { encoding: "utf8", maxBuffer: 12 * 1024 * 1024 }
    );
    const meta = JSON.parse(rawInfo);
    const originalDuration = Number(meta.duration || 0);
    if (!originalDuration || originalDuration <= 0) {
      return NextResponse.json(
        { error: "No se pudo leer la duración del video." },
        { status: 400, headers }
      );
    }

    const urlTs = platform === "youtube" ? parseYoutubeTimestamp(url) : null;
    const heatmapMoments =
      platform === "youtube"
        ? detectHeatmapMoments((meta.heatmap || []) as YoutubeHeatmapPoint[], originalDuration, targetDuration)
        : [];

    let sectionStart = 0;
    let sectionEnd = originalDuration;
    if (platform === "youtube" && originalDuration > 45) {
      const anchor = urlTs ?? heatmapMoments[0]?.startSec ?? 0;
      sectionStart = Math.max(0, Math.floor(anchor - 10));
      sectionEnd = Math.min(originalDuration, sectionStart + 45);
    }

    const videoPath = path.join(workDir, "source.mp4");
    const dlArgs = [
      ...cookieArgs,
      "--no-playlist",
      "--no-warnings",
      "-f",
      "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
      "--merge-output-format",
      "mp4",
      "--recode-video",
      "mp4",
      "-o",
      videoPath,
    ];
    if (platform === "youtube" && originalDuration > 45) {
      dlArgs.push("--download-sections", `*${sectionStart}-${sectionEnd}`);
      dlArgs.push("--force-keyframes-at-cuts");
    }
    dlArgs.push(url);

    execFileSync(ytDlpBin, dlArgs, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });

    if (!fs.existsSync(videoPath)) {
      throw new Error("No se generó el archivo MP4 temporal.");
    }

    const clipDuration = Math.max(0.5, sectionEnd - sectionStart);
    let chosenStart = 0;
    let momentLabel = "🎬 Inicio";

    if (urlTs !== null && urlTs >= sectionStart && urlTs < sectionEnd) {
      chosenStart = Math.max(0, urlTs - sectionStart);
      momentLabel = "⏱ Marca del enlace";
    } else if (heatmapMoments[0] && heatmapMoments[0].startSec >= sectionStart && heatmapMoments[0].startSec < sectionEnd) {
      chosenStart = Math.max(0, heatmapMoments[0].startSec - sectionStart);
      momentLabel = heatmapMoments[0].label;
    } else {
      const audioMoments = detectAudioEnergyMoments(videoPath, clipDuration, targetDuration);
      if (audioMoments[0]) {
        chosenStart = audioMoments[0].startSec;
        momentLabel = audioMoments[0].label;
      }
    }

    const chosenDur = Math.min(targetDuration, Math.max(0.5, clipDuration - chosenStart));
    const title = cleanStickerTitle(meta.title || meta.fulltitle || `${platform} viral`);
    const { suggestedCategory, suggestedTags } = classifyStickerMetadata({
      title: meta.title || meta.fulltitle,
      description: meta.description,
      tags: meta.tags,
      categories: meta.categories,
      channel: meta.channel || meta.uploader || meta.creator,
    });

    const finalCategory =
      requestedCategory && requestedCategory !== "auto" ? requestedCategory : suggestedCategory;

    const makeScript = path.join(process.cwd(), "scripts", "make_sticker.mjs");
    const outRoot = path.join(workDir, "out");
    const makeOut = execFileSync(
      process.execPath,
      [
        makeScript,
        "--input",
        videoPath,
        "--start",
        String(chosenStart),
        "--duration",
        String(chosenDur),
        "--title",
        title,
        "--tags",
        suggestedTags.join(","),
        "--crop",
        cropMode,
        "--out",
        outRoot,
      ],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }
    );

    const parsed = JSON.parse(makeOut);
    const metaInfo = parsed.metadata;
    const outDir = parsed.output_dir;

    if (mode === "preview") {
      const draftData = {
        draftId,
        platform,
        title,
        category: finalCategory,
        tags: suggestedTags,
        isPremium,
        priceCents,
        checkoutUrl,
        sourcePath: videoPath,
        clipDuration: Number(clipDuration.toFixed(2)),
        cropMode,
        outDir,
        metaInfo,
        detectedMoment: { label: momentLabel, startSec: chosenStart, durationSec: chosenDur },
      };
      fs.writeFileSync(path.join(workDir, "draft.json"), JSON.stringify(draftData, null, 2), "utf8");

      return NextResponse.json(
        {
          ok: true,
          draftId,
          platform,
          title,
          category: finalCategory,
          tags: suggestedTags,
          isPremium,
          priceCents,
          checkoutUrl,
          clipDuration: draftData.clipDuration,
          durationSec: metaInfo.duration_sec,
          webpBytes: metaInfo.webp_bytes,
          oggBytes: metaInfo.ogg_bytes,
          detectedMoment: draftData.detectedMoment,
          previewUrl: `/api/admin/import-url?draft=${draftId}&file=preview.mp4`,
          thumbUrl: `/api/admin/import-url?draft=${draftId}&file=thumb.webp`,
        },
        { headers }
      );
    }

    const { sticker, pageUrl } = await publishOutDirToSupabase({
      supabase: auth.supabase,
      outDir,
      metaInfo,
      title,
      category: finalCategory,
      tags: suggestedTags,
      isPremium,
      priceCents,
      checkoutUrl,
    });

    fs.rmSync(workDir, { recursive: true, force: true });

    return NextResponse.json(
      {
        ok: true,
        platform,
        sticker,
        pageUrl,
        detectedMoment: { label: momentLabel, startSec: chosenStart, durationSec: chosenDur },
        suggestedCategory,
      },
      { headers }
    );
  } catch (err) {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/confirm you.*not a bot|Sign in to confirm|captcha|login required/i.test(rawMsg)) {
      return NextResponse.json(
        {
          error:
            "La plataforma pidió verificación anti-bot. Coloca youtube-cookies.txt o tiktok-cookies.txt en la carpeta del proyecto e inténtalo de nuevo.",
        },
        { status: 422, headers }
      );
    }
    return NextResponse.json({ error: rawMsg }, { status: 500, headers });
  }
}
