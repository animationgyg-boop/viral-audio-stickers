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

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getAdminCorsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const ytDlpBin = findYtDlpBinary();
  if (!ytDlpBin) {
    return NextResponse.json(
      {
        error:
          "La importación masiva de TikTok/YouTube requiere ejecutar el servidor local (http://localhost:3000) con yt-dlp en .venv.",
      },
      { status: 501, headers }
    );
  }

  const jobId = crypto.randomBytes(6).toString("hex");
  const workDir = path.join(TMP_DIR, `bulk_${jobId}`);

  try {
    const body = await req.json();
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

    // Asegurar slug único antes de subir a Supabase Storage
    let slug = metaInfo.slug;
    const { data: existing } = await auth.supabase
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
      const { error: upErr } = await auth.supabase.storage
        .from("stickers-media")
        .upload(remotePath, bytes, { contentType: u.contentType, upsert: true });
      if (upErr) throw new Error(`Storage error (${u.file}): ${upErr.message}`);
      paths[u.key] = remotePath;
    }

    const row = {
      slug,
      title,
      tags: suggestedTags,
      category: finalCategory,
      pack_name: metaInfo.pack_name || "Viral Audio Stickers",
      publisher: metaInfo.publisher || "AudioStickers.lat",
      duration_sec: metaInfo.duration_sec,
      width: metaInfo.width,
      height: metaInfo.height,
      fps: metaInfo.fps,
      webp_bytes: metaInfo.webp_bytes,
      ogg_bytes: metaInfo.ogg_bytes,
      sound_sha256: metaInfo.sound_sha256,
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

    const { data: inserted, error: dbErr } = await auth.supabase
      .from("stickers")
      .insert(row)
      .select()
      .single();

    if (dbErr) throw new Error(dbErr.message);

    return NextResponse.json(
      {
        ok: true,
        platform,
        sticker: inserted,
        pageUrl: `/sticker/${slug}`,
        detectedMoment: { label: momentLabel, startSec: chosenStart, durationSec: chosenDur },
        suggestedCategory,
      },
      { headers }
    );
  } catch (err) {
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
  } finally {
    try {
      fs.rmSync(workDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
  }
}
