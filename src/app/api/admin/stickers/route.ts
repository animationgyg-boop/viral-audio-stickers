import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isAuthorized(req: NextRequest): boolean {
  const configured = process.env.ADMIN_PASSWORD || "";
  if (!configured) return false;
  const provided = req.headers.get("x-admin-password") || "";
  return provided === configured;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Contraseña de administrador incorrecta." }, { status: 401 });
  }
  const supabase = getAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("stickers")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = data || [];
  let needsMigration = false;
  if (rows.length > 0) {
    needsMigration = !("price_cents" in rows[0]) || !("whatsapp_delivery_url" in rows[0]);
  } else {
    const probe = await supabase.from("stickers").select("price_cents,whatsapp_delivery_url,checkout_url").limit(1);
    if (probe.error && /column/i.test(probe.error.message)) {
      needsMigration = true;
    }
  }

  return NextResponse.json({ stickers: rows, needsMigration });
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Contraseña de administrador incorrecta." }, { status: 401 });
  }
  const supabase = getAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." }, { status: 500 });
  }

  const body = await req.json();
  const id = String(body.id || "");
  if (!id) {
    return NextResponse.json({ error: "Falta id del sticker." }, { status: 400 });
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

  let res = await supabase.from("stickers").update(payload).eq("id", id).select().single();

  if (res.error && /column/i.test(res.error.message)) {
    delete payload.price_cents;
    delete payload.whatsapp_delivery_url;
    delete payload.checkout_url;
    res = await supabase.from("stickers").update(payload).eq("id", id).select().single();
    if (!res.error) {
      return NextResponse.json({
        sticker: res.data,
        needsMigration: true,
        warning: "Guardado sin columnas v2. Ejecuta supabase/migration_v2_mobile_delivery.sql en Supabase.",
      });
    }
  }

  if (res.error) {
    return NextResponse.json({ error: res.error.message }, { status: 500 });
  }

  return NextResponse.json({ sticker: res.data, needsMigration: false });
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Contraseña de administrador incorrecta." }, { status: 401 });
  }
  const supabase = getAdminClient();
  if (!supabase) {
    return NextResponse.json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id") || "";
  if (!id) {
    return NextResponse.json({ error: "Falta id del sticker." }, { status: 400 });
  }

  const { error } = await supabase.from("stickers").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
