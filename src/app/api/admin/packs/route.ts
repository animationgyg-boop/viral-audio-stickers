import { NextRequest, NextResponse } from "next/server";
import { getAdminCorsHeaders, verifyAdminRequest } from "@/lib/adminAuth";

function slugify(text: string): string {
  return (
    String(text || "pack")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "pack"
  );
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getAdminCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const [{ data: packs, error: pErr }, { data: links }] = await Promise.all([
    auth.supabase.from("packs").select("*").order("created_at", { ascending: false }),
    auth.supabase.from("pack_stickers").select("pack_id, sticker_id, position").order("position", { ascending: true }),
  ]);

  if (pErr) {
    return NextResponse.json({ error: pErr.message }, { status: 500, headers });
  }

  const byPack = new Map<string, string[]>();
  for (const row of links || []) {
    const list = byPack.get(row.pack_id) || [];
    list.push(row.sticker_id);
    byPack.set(row.pack_id, list);
  }

  const out = (packs || []).map((p) => ({
    ...p,
    sticker_ids: byPack.get(p.id) || [],
  }));

  return NextResponse.json({ packs: out }, { headers });
}

export async function POST(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const body = await req.json();
  const name = String(body.name || "").trim();
  const description = String(body.description || "").trim() || null;
  const isPremium = Boolean(body.is_premium);
  const priceCents = isPremium ? Math.max(0, Math.round(Number(body.price_cents || 0))) : 0;
  const stickerIds: string[] = Array.isArray(body.sticker_ids)
    ? body.sticker_ids.map(String).filter(Boolean)
    : [];

  if (!name) {
    return NextResponse.json({ error: "El nombre del pack es obligatorio." }, { status: 400, headers });
  }
  if (stickerIds.length === 0) {
    return NextResponse.json({ error: "Selecciona al menos 1 sticker para el pack." }, { status: 400, headers });
  }

  let slug = slugify(name);
  const { data: existing } = await auth.supabase.from("packs").select("id").eq("slug", slug).maybeSingle();
  if (existing) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;

  const { data: firstSticker } = await auth.supabase
    .from("stickers")
    .select("thumb_path")
    .eq("id", stickerIds[0])
    .maybeSingle();

  const { data: createdPack, error: cErr } = await auth.supabase
    .from("packs")
    .insert({
      slug,
      name,
      description,
      cover_thumb_path: firstSticker?.thumb_path || null,
      is_premium: isPremium,
      price_cents: priceCents,
      is_published: true,
    })
    .select()
    .single();

  if (cErr) {
    return NextResponse.json({ error: cErr.message }, { status: 500, headers });
  }

  const packStickersRows = stickerIds.map((sid, idx) => ({
    pack_id: createdPack.id,
    sticker_id: sid,
    position: idx,
  }));

  const { error: lErr } = await auth.supabase.from("pack_stickers").insert(packStickersRows);
  if (lErr) {
    return NextResponse.json({ error: lErr.message }, { status: 500, headers });
  }

  return NextResponse.json({ ok: true, pack: { ...createdPack, sticker_ids: stickerIds } }, { headers });
}

export async function DELETE(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Falta id del pack." }, { status: 400, headers });
  }

  const { error } = await auth.supabase.from("packs").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers });
  }
  return NextResponse.json({ ok: true }, { headers });
}
