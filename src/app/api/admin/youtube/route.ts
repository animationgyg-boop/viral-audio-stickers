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
  isValidYoutubeUrl,
  parseYoutubeTimestamp,
  type SmartMoment,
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

function findCookiesFile(): string | null {
  const p = path.join(process.cwd(), "youtube-cookies.txt");
  return fs.existsSync(p) ? p : null;
}

function cleanupOldTempClips() {
  if (!fs.existsSync(TMP_DIR)) return;
  const cutoff = Date.now() - 20 * 60 * 1000;
  for (const name of fs.readdirSync(TMP_DIR)) {
    const p = path.join(TMP_DIR, name);
    try {
      const st = fs.statSync(p);
      if (st.mtimeMs < cutoff) fs.unlinkSync(p);
    } catch {
      // ignore
    }
  }
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getAdminCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const { searchParams } = new URL(req.url);
  const clipId = searchParams.get("clip") || "";
  if (!/^[a-zA-Z0-9_-]{8,40}$/.test(clipId)) {
    return NextResponse.json({ error: "clip inválido." }, { status: 400, headers });
  }
  const filePath = path.join(TMP_DIR, `${clipId}.mp4`);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "Clip temporal expirado o no encontrado." }, { status: 404, headers });
  }
  const buf = fs.readFileSync(filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "video/mp4",
      "Content-Length": String(buf.length),
      "Cache-Control": "no-store",
    },
  });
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
          "La descarga inteligente de YouTube requiere ejecutar el servidor local (http://localhost:3000) con yt-dlp instalado en .venv.",
      },
      { status: 501, headers }
    );
  }

  try {
    const body = await req.json();
    const url = String(body.url || "").trim();
    if (!url || !isValidYoutubeUrl(url)) {
      return NextResponse.json(
        { error: "Ingresa un enlace válido de YouTube o YouTube Shorts." },
        { status: 400, headers }
      );
    }

    cleanupOldTempClips();
    fs.mkdirSync(TMP_DIR, { recursive: true });
    const cookiesPath = findCookiesFile();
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
        { error: "No se pudo leer la duración del video de YouTube." },
        { status: 400, headers }
      );
    }

    const urlTs = parseYoutubeTimestamp(url);
    const heatmapPoints = (meta.heatmap || []) as YoutubeHeatmapPoint[];
    const heatmapMoments = detectHeatmapMoments(heatmapPoints, originalDuration, 4);

    // Si dura > 45s, descargamos una ventana inteligente de 45s alrededor del mejor momento
    let sectionStart = 0;
    let sectionEnd = originalDuration;
    if (originalDuration > 45) {
      const anchor = urlTs ?? heatmapMoments[0]?.startSec ?? 0;
      sectionStart = Math.max(0, Math.floor(anchor - 10));
      sectionEnd = Math.min(originalDuration, sectionStart + 45);
    }

    const clipId = crypto.randomBytes(8).toString("hex");
    const outPath = path.join(TMP_DIR, `${clipId}.mp4`);

    const dlArgs = [
      ...cookieArgs,
      "--no-playlist",
      "--no-warnings",
      "-f",
      "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best[height<=480]/best",
      "--merge-output-format",
      "mp4",
      "--recode-video",
      "mp4",
      "-o",
      outPath,
    ];
    if (originalDuration > 45) {
      dlArgs.push("--download-sections", `*${sectionStart}-${sectionEnd}`);
      dlArgs.push("--force-keyframes-at-cuts");
    }
    dlArgs.push(url);

    execFileSync(ytDlpBin, dlArgs, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 8 * 1024 * 1024,
    });

    if (!fs.existsSync(outPath)) {
      throw new Error("yt-dlp no generó el archivo MP4 esperado.");
    }

    const clipDuration = Math.max(0.5, sectionEnd - sectionStart);
    const moments: SmartMoment[] = [];

    if (urlTs !== null && urlTs >= sectionStart && urlTs < sectionEnd) {
      const relStart = Number((urlTs - sectionStart).toFixed(2));
      moments.push({
        label: "⏱ Marca del enlace",
        startSec: relStart,
        endSec: Number(Math.min(clipDuration, relStart + 4).toFixed(2)),
        source: "timestamp",
        score: 1,
      });
    }

    for (const hm of heatmapMoments) {
      if (hm.startSec >= sectionStart && hm.startSec < sectionEnd) {
        const relStart = Number((hm.startSec - sectionStart).toFixed(2));
        moments.push({
          ...hm,
          startSec: relStart,
          endSec: Number(Math.min(clipDuration, relStart + 4).toFixed(2)),
        });
      }
    }

    if (moments.length === 0) {
      const audioMoments = detectAudioEnergyMoments(outPath, clipDuration, 4);
      moments.push(...audioMoments);
    }

    if (moments.length === 0) {
      moments.push({
        label: "🎬 Inicio recomendado",
        startSec: 0,
        endSec: Number(Math.min(clipDuration, 4).toFixed(2)),
        source: "default",
        score: 0,
      });
    }

    const { suggestedCategory, suggestedTags } = classifyStickerMetadata({
      title: meta.title,
      description: meta.description,
      tags: meta.tags,
      categories: meta.categories,
      channel: meta.channel || meta.uploader,
    });

    const suggestedTitle = cleanStickerTitle(meta.title || "");

    return NextResponse.json(
      {
        ok: true,
        clipId,
        clipUrl: `/api/admin/youtube?clip=${clipId}`,
        clipOffsetSec: sectionStart,
        clipDuration: Number(clipDuration.toFixed(2)),
        originalDuration: Number(originalDuration.toFixed(2)),
        suggestedTitle,
        suggestedCategory,
        suggestedTags,
        moments,
      },
      { headers }
    );
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/confirm you.*not a bot|Sign in to confirm/i.test(rawMsg)) {
      return NextResponse.json(
        {
          error:
            "YouTube pidió verificación anti-bot para descargar desde esta IP. Coloca tu archivo youtube-cookies.txt (exportado de tu sesión de YouTube) en la carpeta del proyecto o carga el video directamente con 'Elegir video...'.",
        },
        { status: 422, headers }
      );
    }
    return NextResponse.json(
      { error: rawMsg },
      { status: 500, headers }
    );
  }
}
