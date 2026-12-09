#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_BYTES = 1_000_000;
const SAFE_WEBP_TARGET = 980_000;

const PRESETS = [
  { side: 512, fps: 20, q: 75 },
  { side: 512, fps: 15, q: 65 },
  { side: 384, fps: 15, q: 60 },
  { side: 320, fps: 12, q: 55 },
  { side: 256, fps: 12, q: 45 },
  { side: 192, fps: 10, q: 35 },
  { side: 160, fps: 8, q: 25 },
  { side: 128, fps: 6, q: 20 },
];

function parseArgs(argv) {
  const args = {
    start: 0,
    duration: null,
    maxDuration: 10,
    title: "",
    pack: "Viral Audio Stickers",
    publisher: "WA Sticker Hub",
    tags: [],
    crop: "fit",
    stereo: false,
    outDir: path.join(__dirname, "output"),
  };

  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta valor para ${k}`);
      return argv[++i];
    };
    if (k === "--input" || k === "-i") args.input = next();
    else if (k === "--start" || k === "-s") args.start = Math.max(0, Number(next()) || 0);
    else if (k === "--duration" || k === "-d") args.duration = Math.max(0.2, Number(next()) || 0);
    else if (k === "--max-duration") args.maxDuration = Math.max(1, Number(next()) || 10);
    else if (k === "--title" || k === "-t") args.title = next();
    else if (k === "--pack") args.pack = next();
    else if (k === "--publisher") args.publisher = next();
    else if (k === "--tags") args.tags = next().split(",").map((s) => s.trim()).filter(Boolean);
    else if (k === "--crop") args.crop = next() === "square" ? "square" : "fit";
    else if (k === "--stereo") args.stereo = true;
    else if (k === "--out" || k === "-o") args.outDir = path.resolve(next());
    else if (k === "--help" || k === "-h") {
      printUsage();
      process.exit(0);
    } else {
      throw new Error(`Argumento desconocido: ${k}`);
    }
  }
  if (!args.input) {
    printUsage();
    throw new Error("Debes indicar --input <ruta_del_video>");
  }
  return args;
}

function printUsage() {
  console.log(`Uso:
  node make_sticker.mjs --input <video> [opciones]

Opciones:
  --start <seg>        Segundo inicial (default: 0)
  --duration <seg>     Duración del recorte (default: auto hasta --max-duration)
  --max-duration <seg> Tope automático si no pasas --duration (default: 10)
  --title <texto>      Título para metadata y slug
  --pack <texto>       Nombre del paquete WhatsApp (default: "Viral Audio Stickers")
  --publisher <texto>  Autor del paquete WhatsApp (default: "WA Sticker Hub")
  --tags <a,b,c>       Etiquetas separadas por coma
  --crop <fit|square>  fit = conserva aspecto con fondo transparente; square = recorte 1:1
  --stereo             Codifica audio Opus en estéreo (default: mono 32 kbps)
  --out <carpeta>      Carpeta raíz de salida (default: ./output)`);
}

function slugify(text) {
  return String(text || "sticker")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "sticker";
}

function runBin(bin, args) {
  return execFileSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function probeMedia(inputPath) {
  const raw = runBin("ffprobe", [
    "-v", "error",
    "-show_format",
    "-show_streams",
    "-of", "json",
    inputPath,
  ]);
  const info = JSON.parse(raw);
  const video = (info.streams || []).find((s) => s.codec_type === "video");
  const audio = (info.streams || []).find((s) => s.codec_type === "audio");
  const duration = Number(info.format?.duration || video?.duration || 0);
  if (!video) throw new Error("El archivo de entrada no contiene stream de video.");
  if (!audio) throw new Error("El video de entrada no tiene pista de audio.");
  return {
    duration,
    width: Number(video.width || 0),
    height: Number(video.height || 0),
    channels: Number(audio.channels || 1),
  };
}

function buildVideoFilter(side, cropMode, fps) {
  const scalePart = cropMode === "square"
    ? `scale=${side}:${side}:force_original_aspect_ratio=increase,crop=${side}:${side}`
    : `scale=${side}:${side}:force_original_aspect_ratio=decrease,pad=${side}:${side}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`;
  return `fps=${fps},${scalePart},format=rgba`;
}

// --- RIFF WebP & WhatsApp EXIF (tag 0x5741) helpers matching WhatsApp/WA-audio-stickers ---
function readWebpChunks(buf) {
  if (buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WEBP") {
    throw new Error("El archivo generado no es un WebP RIFF válido.");
  }
  const chunks = [];
  let i = 12;
  while (i + 8 <= buf.length) {
    const fourcc = buf.subarray(i, i + 4).toString("ascii");
    const size = buf.readUInt32LE(i + 4);
    const data = Buffer.from(buf.subarray(i + 8, i + 8 + size));
    chunks.push({ fourcc, data });
    i += 8 + size + (size & 1);
  }
  return chunks;
}

function makeChunk(fourcc, data) {
  const pad = data.length & 1;
  const out = Buffer.alloc(8 + data.length + pad);
  out.write(fourcc, 0, 4, "ascii");
  out.writeUInt32LE(data.length, 4);
  data.copy(out, 8);
  return out;
}

function packIdFor(packName, publisher) {
  if (!packName && !publisher) return crypto.randomUUID();
  const h = crypto.createHash("sha256").update(`stickers-con-sonido|${packName}|${publisher}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`;
}

function buildWhatsappExif({ packName, publisher, soundSha256 }) {
  const meta = {
    "sticker-pack-id": packIdFor(packName, publisher),
    ...(packName ? { "sticker-pack-name": packName.slice(0, 128) } : {}),
    ...(publisher ? { "sticker-pack-publisher": publisher.slice(0, 128) } : {}),
    emojis: ["🔊"],
    "sound-sha256": soundSha256,
  };
  const jsonBytes = Buffer.from(JSON.stringify(meta), "utf8");
  const out = Buffer.alloc(26 + jsonBytes.length);
  // TIFF big-endian header + single IFD entry 0x5741 ("WA")
  out.set([0x4d, 0x4d, 0x00, 0x2a], 0);
  out.writeUInt32BE(8, 4);
  out.writeUInt16BE(1, 8);
  out.writeUInt16BE(0x5741, 10);
  out.writeUInt16BE(7, 12);
  out.writeUInt32BE(jsonBytes.length, 14);
  out.writeUInt32BE(26, 18);
  out.writeUInt32BE(0, 22);
  jsonBytes.copy(out, 26);
  return { exifBuffer: out, meta };
}

function injectWhatsappExif(webpPath, metaParams) {
  const raw = fs.readFileSync(webpPath);
  const chunks = readWebpChunks(raw).filter((c) => c.fourcc !== "EXIF");
  const vp8x = chunks.find((c) => c.fourcc === "VP8X");
  if (vp8x) {
    const flags = Buffer.from(vp8x.data);
    flags[0] |= 0x08; // Mark EXIF flag present
    vp8x.data = flags;
  }
  const { exifBuffer, meta } = buildWhatsappExif(metaParams);
  const body = Buffer.concat([
    Buffer.from("WEBP", "ascii"),
    ...chunks.map((c) => makeChunk(c.fourcc, c.data)),
    makeChunk("EXIF", exifBuffer),
  ]);
  const riff = Buffer.alloc(8);
  riff.write("RIFF", 0, 4, "ascii");
  riff.writeUInt32LE(body.length, 4);
  const finalBuf = Buffer.concat([riff, body]);
  fs.writeFileSync(webpPath, finalBuf);
  return { bytes: finalBuf.length, meta };
}

function encodeAudioOgg(inputPath, start, dur, outPath, stereo) {
  const channels = stereo ? 2 : 1;
  const maxBr = stereo ? 64000 : 32000;
  const minBr = stereo ? 24000 : 12000;
  const targetBr = Math.max(minBr, Math.min(maxBr, Math.floor((0.9 * MAX_BYTES * 8) / dur)));

  for (const br of [targetBr, minBr]) {
    runBin("ffmpeg", [
      "-y",
      "-ss", String(start),
      "-t", String(dur),
      "-i", inputPath,
      "-vn",
      "-ac", String(channels),
      "-ar", "48000",
      "-c:a", "libopus",
      "-b:a", String(br),
      "-vbr", "on",
      "-application", stereo ? "audio" : "voip",
      "-f", "ogg",
      outPath,
    ]);
    const size = fs.statSync(outPath).size;
    if (size <= MAX_BYTES) {
      const sha256 = crypto.createHash("sha256").update(fs.readFileSync(outPath)).digest("base64");
      return { bytes: size, bitrate: br, channels, sha256 };
    }
  }
  throw new Error(`El audio OGG excede el límite de ${MAX_BYTES} bytes de WhatsApp.`);
}

function encodeAnimatedWebpWithFallback(inputPath, start, dur, cropMode, outPath, exifParams) {
  for (const preset of PRESETS) {
    const vf = buildVideoFilter(preset.side, cropMode, preset.fps);
    runBin("ffmpeg", [
      "-y",
      "-ss", String(start),
      "-t", String(dur),
      "-i", inputPath,
      "-an",
      "-vf", vf,
      "-c:v", "libwebp_anim",
      "-lossless", "0",
      "-loop", "0",
      "-preset", "default",
      "-q:v", String(preset.q),
      "-f", "webp",
      outPath,
    ]);

    const injected = injectWhatsappExif(outPath, exifParams);
    if (injected.bytes <= SAFE_WEBP_TARGET || injected.bytes <= MAX_BYTES) {
      return { ...preset, bytes: injected.bytes, meta: injected.meta };
    }
  }
  throw new Error(`No se pudo comprimir el WebP animado por debajo de ${MAX_BYTES} bytes.`);
}

function main() {
  const args = parseArgs(process.argv);
  const inputPath = path.resolve(args.input);
  if (!fs.existsSync(inputPath)) throw new Error(`No existe el archivo: ${inputPath}`);

  const media = probeMedia(inputPath);
  const available = Math.max(0.2, media.duration - args.start);
  const dur = args.duration != null
    ? Math.min(available, args.duration)
    : Math.min(available, args.maxDuration);

  const rawTitle = args.title || path.basename(inputPath, path.extname(inputPath));
  const slug = slugify(rawTitle);
  const targetDir = path.join(args.outDir, slug);
  fs.mkdirSync(targetDir, { recursive: true });

  const oggPath = path.join(targetDir, "audio.ogg");
  const webpPath = path.join(targetDir, "sticker.webp");
  const thumbPath = path.join(targetDir, "thumb.webp");
  const previewPath = path.join(targetDir, "preview.mp4");
  const extClipPath = path.join(targetDir, "extension_clip.mp4");
  const metaPath = path.join(targetDir, "metadata.json");

  const useStereo = args.stereo && media.channels >= 2;
  const audioInfo = encodeAudioOgg(inputPath, args.start, dur, oggPath, useStereo);

  const webpInfo = encodeAnimatedWebpWithFallback(inputPath, args.start, dur, args.crop, webpPath, {
    packName: args.pack,
    publisher: args.publisher,
    soundSha256: audioInfo.sha256,
  });

  // Static 512x512 WebP thumbnail for web catalog grids
  const thumbScale = args.crop === "square"
    ? "scale=512:512:force_original_aspect_ratio=increase,crop=512:512"
    : "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000";
  runBin("ffmpeg", [
    "-y",
    "-ss", String(args.start),
    "-i", inputPath,
    "-frames:v", "1",
    "-vf", `${thumbScale},format=rgba`,
    "-c:v", "libwebp",
    "-q:v", "80",
    thumbPath,
  ]);

  // Web preview MP4 + extension-ready 512x512 clip (H.264 + AAC)
  const mp4Scale = args.crop === "square"
    ? "scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=yuv420p"
    : "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p";

  runBin("ffmpeg", [
    "-y",
    "-ss", String(args.start),
    "-t", String(dur),
    "-i", inputPath,
    "-vf", mp4Scale,
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "24",
    "-movflags", "+faststart",
    "-c:a", "aac",
    "-b:a", "96k",
    "-ac", String(useStereo ? 2 : 1),
    previewPath,
  ]);

  fs.copyFileSync(previewPath, extClipPath);

  const metadata = {
    slug,
    title: rawTitle,
    tags: args.tags,
    pack_name: args.pack,
    publisher: args.publisher,
    duration_sec: Number(dur.toFixed(2)),
    width: webpInfo.side,
    height: webpInfo.side,
    fps: webpInfo.fps,
    webp_quality: webpInfo.q,
    webp_bytes: webpInfo.bytes,
    ogg_bytes: audioInfo.bytes,
    audio_bitrate: audioInfo.bitrate,
    audio_channels: audioInfo.channels,
    sound_sha256: audioInfo.sha256,
    exif_meta: webpInfo.meta,
    files: {
      sticker_webp: webpPath,
      audio_ogg: oggPath,
      thumb_webp: thumbPath,
      preview_mp4: previewPath,
      extension_clip_mp4: extClipPath,
    },
    created_at: new Date().toISOString(),
  };

  fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), "utf8");
  console.log(JSON.stringify({ ok: true, output_dir: targetDir, metadata }, null, 2));
}

try {
  main();
} catch (err) {
  console.error("ERROR:", err.message || err);
  process.exit(1);
}
