import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getPublicMediaUrl, type Sticker } from "@/lib/supabase";

function corsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  const allowed =
    origin.startsWith("chrome-extension://") ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    origin === "http://localhost:3000" ||
    (Boolean(process.env.NEXT_PUBLIC_SITE_URL) && origin === process.env.NEXT_PUBLIC_SITE_URL);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
  };
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const headers = corsHeaders(req);
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    return NextResponse.json(
      { error: "Falta token de sesión. Inicia sesión con Google y conecta la extensión." },
      { status: 401, headers }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Configuración de Supabase incompleta en el servidor." },
      { status: 500, headers }
    );
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return NextResponse.json(
      { error: "Sesión expirada o inválida. Vuelve a conectar tu cuenta desde /favoritos." },
      { status: 401, headers }
    );
  }

  const user = userData.user;

  const [{ data: favRows, error: favErr }, { data: purchaseRows }] = await Promise.all([
    admin
      .from("user_favorites")
      .select("sticker_id, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    admin
      .from("user_purchases")
      .select("sticker_id")
      .eq("user_id", user.id),
  ]);

  if (favErr) {
    return NextResponse.json({ error: favErr.message }, { status: 500, headers });
  }

  const favIds = (favRows || []).map((r) => String(r.sticker_id));
  if (favIds.length === 0) {
    return NextResponse.json(
      { user: { id: user.id, email: user.email }, favorites: [] },
      { headers }
    );
  }

  const purchasedIds = new Set((purchaseRows || []).map((p) => String(p.sticker_id)));

  const { data: stickersData, error: stErr } = await admin
    .from("stickers")
    .select("*")
    .in("id", favIds)
    .eq("is_published", true);

  if (stErr) {
    return NextResponse.json({ error: stErr.message }, { status: 500, headers });
  }

  const byId = new Map<string, Sticker>(
    ((stickersData as Sticker[]) || []).map((s) => [s.id, s])
  );

  const favorites = favIds
    .map((id) => byId.get(id))
    .filter((s): s is Sticker => Boolean(s))
    .filter((s) => !s.is_premium || purchasedIds.has(s.id))
    .map((s) => ({
      id: s.id,
      slug: s.slug,
      title: s.title,
      category: s.category,
      duration_sec: s.duration_sec,
      width: s.width,
      height: s.height,
      is_premium: s.is_premium,
      webpUrl: getPublicMediaUrl(s.webp_path),
      oggUrl: getPublicMediaUrl(s.ogg_path),
      thumbUrl: getPublicMediaUrl(s.thumb_path),
      previewUrl: getPublicMediaUrl(s.preview_mp4_path),
    }));

  return NextResponse.json(
    {
      user: { id: user.id, email: user.email },
      favorites,
    },
    { headers }
  );
}
