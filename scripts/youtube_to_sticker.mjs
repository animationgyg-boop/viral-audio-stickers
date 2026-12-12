#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function findYtDlp() {
  const localWin = path.join(ROOT, ".venv", "Scripts", "yt-dlp.exe");
  if (fs.existsSync(localWin)) return localWin;
  return "yt-dlp";
}

function parseArgs(argv) {
  const out = { url: "", start: "0", duration: "4", title: "", category: "viral", tags: "", crop: "square", premium: false, price: "0" };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const next = () => argv[++i] || "";
    if (k === "--url" || k === "-u") out.url = next();
    else if (k === "--start" || k === "-s") out.start = next();
    else if (k === "--duration" || k === "-d") out.duration = next();
    else if (k === "--title" || k === "-t") out.title = next();
    else if (k === "--category" || k === "-c") out.category = next();
    else if (k === "--tags") out.tags = next();
    else if (k === "--crop") out.crop = next();
    else if (k === "--premium") out.premium = true;
    else if (k === "--price") out.price = next();
  }
  if (!out.url) throw new Error("Uso: node scripts/youtube_to_sticker.mjs --url <youtube_url> [--start 0 --duration 4 --title ...]");
  return out;
}

function main() {
  const args = parseArgs(process.argv);
  const ytDlp = findYtDlp();
  const tmpDir = path.join(ROOT, "tmp-youtube");
  fs.mkdirSync(tmpDir, { recursive: true });
  const tmpMp4 = path.join(tmpDir, `cli_${Date.now()}.mp4`);

  console.log("1/2 Descargando video de YouTube...");
  execFileSync(ytDlp, [
    "--no-playlist",
    "-f", "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/best[height<=480][ext=mp4]/best",
    "--merge-output-format", "mp4",
    "-o", tmpMp4,
    args.url,
  ], { stdio: "inherit" });

  console.log("2/2 Procesando sticker y subiendo a Supabase...");
  const pubArgs = [
    path.join(__dirname, "video_to_web.mjs"),
    "--input", tmpMp4,
    "--start", args.start,
    "--duration", args.duration,
    "--category", args.category,
    "--crop", args.crop,
  ];
  if (args.title) pubArgs.push("--title", args.title);
  if (args.tags) pubArgs.push("--tags", args.tags);
  if (args.premium) pubArgs.push("--premium", "--price", args.price);

  execFileSync(process.execPath, pubArgs, { stdio: "inherit" });
  fs.unlinkSync(tmpMp4);
}

try {
  main();
} catch (err) {
  console.error("ERROR:", err.message || err);
  process.exit(1);
}
