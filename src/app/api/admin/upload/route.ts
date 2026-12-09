import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  const allowed =
    origin.startsWith("chrome-extension://") ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    origin === "http://localhost:3000" ||
    (Boolean(process.env.NEXT_PUBLIC_SITE_URL) && origin === process.env.NEXT_PUBLIC_SITE_URL);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "x-admin-password, Content-Type",
  };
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
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  const headers = corsHeaders(req);
  const configuredPwd = process.env.ADMIN_PASSWORD || "";
  const providedPwd = req.headers.get("x-admin-password") || "";

  if (!configuredPwd || providedPwd !== configuredPwd) {
    return NextResponse.json(
      { error: "Contraseña de administrador incorrecta (ADMIN_PASSWORD)." },
      { status: 401, headers }
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !serviceKey) {
    return NextResponse.json(
      { error: "Falta configuración de Supabase en el servidor." },
      { status: 500, headers }
    );
  }

  try {
    const form = await req.formData();
    const title = String(form.get("title") || "").trim();
    const category = String(form.get("category") || "viral").trim().toLowerCase() || "viral";
    const tagsRaw = String(form.get("tags") || "");
    const tags = tagsRaw
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const isPremium = String(form.get("is_premium") || "false") === "true";
    const priceCents = isPremium ? Math.max(0, Math.round(Number(form.get("price_cents") || 0))) : 0;
    const checkoutUrl = String(form.get("checkout_url") || "").trim() || null;
    const packName = String(form.get("pack_name") || "AudioStickers Pack").trim() || "AudioStickers Pack";
    const publisher = String(form.get("publisher") || "AudioStickers.lat").trim() || "AudioStickers.lat";
    const durationSec = Math.max(0.2, Number(form.get("duration_sec") || 3));
    const width = Math.max(64, Math.round(Number(form.get("width") || 512)));
    const height = Math.max(64, Math.round(Number(form.get("height") || 512)));
    const fps = Math.max(1, Math.round(Number(form.get("fps") || 15)));
    const soundSha = String(form.get("sound_sha256") || "");

    const stickerWebp = form.get("sticker_webp");
    const audioOgg = form.get("audio_ogg");
    const thumbWebp = form.get("thumb_webp");
    const previewVideo = form.get("preview_video");

    if (!title) {
      return NextResponse.json({ error: "El título es obligatorio." }, { status: 400, headers });
    }
    if (
      !(stickerWebp instanceof Blob) ||
      !(audioOgg instanceof Blob) ||
      !(thumbWebp instanceof Blob) ||
      !(previewVideo instanceof Blob)
    ) {
      return NextResponse.json(
        { error: "Faltan archivos requeridos (sticker_webp, audio_ogg, thumb_webp, preview_video)." },
        { status: 400, headers }
      );
    }

    const admin = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let slug = slugify(title);
    const { data: existing } = await admin
      .from("stickers")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (existing) {
      slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    }

    const previewExt = (previewVideo.type || "").includes("webm") ? "webm" : "mp4";
    const previewContentType = previewExt === "webm" ? "video/webm" : "video/mp4";

    const uploads = [
      { path: `${slug}/sticker.webp`, blob: stickerWebp, contentType: "image/webp" },
      { path: `${slug}/audio.ogg`, blob: audioOgg, contentType: "audio/ogg" },
      { path: `${slug}/thumb.webp`, blob: thumbWebp, contentType: "image/webp" },
      { path: `${slug}/preview.${previewExt}`, blob: previewVideo, contentType: previewContentType },
    ];

    for (const u of uploads) {
      const buf = Buffer.from(await u.blob.arrayBuffer());
      const { error: upErr } = await admin.storage.from("stickers-media").upload(u.path, buf, {
        contentType: u.contentType,
        upsert: true,
      });
      if (upErr) {
        return NextResponse.json(
          { error: `Error subiendo ${u.path}: ${upErr.message}` },
          { status: 500, headers }
        );
      }
    }

    const row = {
      slug,
      title,
      tags,
      category,
      pack_name: packName,
      publisher,
      duration_sec: Number(durationSec.toFixed(2)),
      width,
      height,
      fps,
      webp_bytes: stickerWebp.size,
      ogg_bytes: audioOgg.size,
      sound_sha256: soundSha,
      webp_path: `${slug}/sticker.webp`,
      ogg_path: `${slug}/audio.ogg`,
      thumb_path: `${slug}/thumb.webp`,
      preview_mp4_path: `${slug}/preview.${previewExt}`,
      extension_clip_path: `${slug}/preview.${previewExt}`,
      is_premium: isPremium,
      price_cents: priceCents,
      checkout_url: checkoutUrl,
      is_published: true,
    };

    const { data: inserted, error: dbErr } = await admin
      .from("stickers")
      .insert(row)
      .select()
      .single();

    if (dbErr) {
      return NextResponse.json({ error: dbErr.message }, { status: 500, headers });
    }

    return NextResponse.json(
      {
        ok: true,
        sticker: inserted,
        pageUrl: `/sticker/${slug}`,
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
