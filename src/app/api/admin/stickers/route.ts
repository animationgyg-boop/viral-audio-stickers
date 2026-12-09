import { NextRequest, NextResponse } from "next/server";
import { getAdminCorsHeaders, verifyAdminRequest } from "@/lib/adminAuth";

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getAdminCorsHeaders(req) });
}

export async function GET(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const { data, error } = await auth.supabase
    .from("stickers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers });
  }

  const rows = data || [];
  let needsMigration = false;
  if (rows.length > 0) {
    needsMigration = !("price_cents" in rows[0]) || !("whatsapp_delivery_url" in rows[0]);
  } else {
    const probe = await auth.supabase
      .from("stickers")
      .select("price_cents,whatsapp_delivery_url,checkout_url")
      .limit(1);
    if (probe.error && /column/i.test(probe.error.message)) {
      needsMigration = true;
    }
  }

  return NextResponse.json({ stickers: rows, needsMigration }, { headers });
}

export async function PATCH(req: NextRequest) {
  const headers = getAdminCorsHeaders(req);
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status, headers });
  }

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Falta id del sticker." }, { status: 400, headers });
  }

  const payload: Record<string, unknown> = {
    title: typeof body.title === "string" ? body.title.trim() : undefined,
    category: typeof body.category === "string" ? body.category.trim().toLowerCase() : undefined,
    is_premium: typeof body.is_premium === "boolean" ? body.is_premium : undefined,
    is_published: typeof body.is_published === "boolean" ? body.is_published : undefined,
    tags: Array.isArray(body.tags) ? body.tags : undefined,
    price_cents: typeof body.price_cents === "number" ? Math.max(0, Math.round(body.price_cents)) : undefined,
    whatsapp_delivery_url:
      body.whatsapp_delivery_url !== undefined
        ? (String(body.whatsapp_delivery_url || "").trim() || null)
        : undefined,
    checkout_url:
      body.checkout_url !== undefined
        ? (String(body.checkout_url || "").trim() || null)
        : undefined,
  };

  Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

  let res = await auth.supabase.from("stickers").update(payload).eq("id", id).select().single();

  if (res.error && /column/i.test(res.error.message)) {
    delete payload.price_cents;
    delete payload.whatsapp_delivery_url;
    delete payload.checkout_url;
    res = await auth.supabase.from("stickers").update(payload).eq("id", id).select().single();
    if (!res.error) {
      return NextResponse.json(
        {
          sticker: res.data,
          needsMigration: true,
          warning: "Guardado sin columnas v2. Ejecuta supabase/migration_v2_mobile_delivery.sql en Supabase.",
        },
        { headers }
      );
    }
  }

  if (res.error) {
    return NextResponse.json({ error: res.error.message }, { status: 500, headers });
  }

  return NextResponse.json({ sticker: res.data, needsMigration: false }, { headers });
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
    return NextResponse.json({ error: "Falta id del sticker." }, { status: 400, headers });
  }

  const { data: row } = await auth.supabase
    .from("stickers")
    .select("webp_path,ogg_path,thumb_path,preview_mp4_path,extension_clip_path")
    .eq("id", id)
    .maybeSingle();

  const { error } = await auth.supabase.from("stickers").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers });
  }

  if (row) {
    const paths = Array.from(
      new Set(
        [row.webp_path, row.ogg_path, row.thumb_path, row.preview_mp4_path, row.extension_clip_path]
          .filter((p): p is string => Boolean(p))
      )
    );
    if (paths.length > 0) {
      await auth.supabase.storage.from("stickers-media").remove(paths);
    }
  }

  return NextResponse.json({ ok: true }, { headers });
}
