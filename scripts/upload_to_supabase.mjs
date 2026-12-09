#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");

function loadEnvLocal() {
  for (const fname of [".env.local", ".env"]) {
    const envPath = path.join(ROOT_DIR, fname);
    if (!fs.existsSync(envPath)) continue;
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

function parseArgs(argv) {
  const args = {
    dir: "",
    category: "viral",
    premium: false,
    priceCents: 0,
    waUrl: "",
    checkoutUrl: "",
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Falta valor para ${k}`);
      return argv[++i];
    };
    if (k === "--dir" || k === "-d") args.dir = path.resolve(next());
    else if (k === "--category" || k === "-c") args.category = next().toLowerCase();
    else if (k === "--premium") args.premium = true;
    else if (k === "--free") args.premium = false;
    else if (k === "--price") args.priceCents = Math.max(0, Math.round(Number(next()) || 0));
    else if (k === "--wa-url") args.waUrl = next();
    else if (k === "--checkout-url") args.checkoutUrl = next();
    else if (k === "--help" || k === "-h") {
      console.log(
        "Uso: node scripts/upload_to_supabase.mjs --dir <carpeta> [--category viral] [--premium] [--price 199] [--wa-url <url>] [--checkout-url <url>]"
      );
      process.exit(0);
    } else {
      throw new Error(`Argumento desconocido: ${k}`);
    }
  }
  if (!args.dir) throw new Error("Debes indicar --dir <carpeta_del_sticker>");
  return args;
}

const FILE_MAP = [
  { key: "webp_path", file: "sticker.webp", contentType: "image/webp" },
  { key: "ogg_path", file: "audio.ogg", contentType: "audio/ogg" },
  { key: "thumb_path", file: "thumb.webp", contentType: "image/webp" },
  { key: "preview_mp4_path", file: "preview.mp4", contentType: "video/mp4" },
  { key: "extension_clip_path", file: "extension_clip.mp4", contentType: "video/mp4" },
];

async function main() {
  loadEnvLocal();
  const args = parseArgs(process.argv);

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRole = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRole) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local");
  }

  const metaPath = path.join(args.dir, "metadata.json");
  if (!fs.existsSync(metaPath)) {
    throw new Error(`No se encontró metadata.json en ${args.dir}`);
  }
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const supabase = createClient(supabaseUrl, serviceRole, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const bucket = "stickers-media";
  const storagePaths = {};

  for (const item of FILE_MAP) {
    const localFile = path.join(args.dir, item.file);
    if (!fs.existsSync(localFile)) {
      throw new Error(`Falta el archivo requerido: ${localFile}`);
    }
    const remotePath = `${meta.slug}/${item.file}`;
    const bytes = fs.readFileSync(localFile);
    const { error: upErr } = await supabase.storage
      .from(bucket)
      .upload(remotePath, bytes, {
        contentType: item.contentType,
        upsert: true,
      });
    if (upErr) throw new Error(`Error subiendo ${remotePath}: ${upErr.message}`);
    storagePaths[item.key] = remotePath;
  }

  const row = {
    slug: meta.slug,
    title: meta.title,
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    category: args.category,
    pack_name: meta.pack_name || "Viral Audio Stickers",
    publisher: meta.publisher || "WA Sticker Hub",
    duration_sec: meta.duration_sec,
    width: meta.width || 512,
    height: meta.height || 512,
    fps: meta.fps || 20,
    webp_bytes: meta.webp_bytes,
    ogg_bytes: meta.ogg_bytes,
    sound_sha256: meta.sound_sha256,
    webp_path: storagePaths.webp_path,
    ogg_path: storagePaths.ogg_path,
    thumb_path: storagePaths.thumb_path,
    preview_mp4_path: storagePaths.preview_mp4_path,
    extension_clip_path: storagePaths.extension_clip_path,
    is_premium: args.premium,
    price_cents: args.premium ? args.priceCents : 0,
    whatsapp_delivery_url: args.waUrl || null,
    checkout_url: args.checkoutUrl || null,
    is_published: true,
  };

  let res = await supabase
    .from("stickers")
    .upsert(row, { onConflict: "slug" })
    .select()
    .single();

  if (res.error && /column/i.test(res.error.message)) {
    delete row.price_cents;
    delete row.whatsapp_delivery_url;
    delete row.checkout_url;
    res = await supabase
      .from("stickers")
      .upsert(row, { onConflict: "slug" })
      .select()
      .single();
  }

  if (res.error) throw new Error(`Error guardando en Supabase DB: ${res.error.message}`);

  console.log(JSON.stringify({ ok: true, sticker: res.data }, null, 2));
}

main().catch((err) => {
  console.error("ERROR:", err.message || err);
  process.exit(1);
});
