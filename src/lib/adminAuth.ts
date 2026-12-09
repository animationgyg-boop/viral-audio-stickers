import { NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DEFAULT_ADMIN_EMAILS = ["animationgyg@gmail.com"];

export function getAdminCorsHeaders(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  const allowed =
    origin.startsWith("chrome-extension://") ||
    /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||
    origin === "http://localhost:3000" ||
    (Boolean(process.env.NEXT_PUBLIC_SITE_URL) && origin === process.env.NEXT_PUBLIC_SITE_URL);

  return {
    "Access-Control-Allow-Origin": allowed ? origin : "*",
    "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, x-admin-password, Content-Type",
  };
}

export function getAdminSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getAllowedAdminEmails(): string[] {
  const envEmails = (process.env.ADMIN_EMAIL || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_ADMIN_EMAILS, ...envEmails]));
}

export async function verifyAdminRequest(
  req: NextRequest
): Promise<{ ok: true; supabase: SupabaseClient; via: "google" | "password" } | { ok: false; status: number; error: string }> {
  const supabase = getAdminSupabaseClient();
  if (!supabase) {
    return { ok: false, status: 500, error: "Falta SUPABASE_SERVICE_ROLE_KEY en el servidor." };
  }

  const authHeader = req.headers.get("authorization") || "";
  const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (bearer) {
    const { data, error } = await supabase.auth.getUser(bearer);
    const email = (data?.user?.email || "").toLowerCase();
    if (!error && email && getAllowedAdminEmails().includes(email)) {
      return { ok: true, supabase, via: "google" };
    }
  }

  const configuredPwd = process.env.ADMIN_PASSWORD || "";
  const providedPwd = req.headers.get("x-admin-password") || "";
  if (configuredPwd && providedPwd === configuredPwd) {
    return { ok: true, supabase, via: "password" };
  }

  return {
    ok: false,
    status: 401,
    error: "No autorizado. Inicia sesión con tu cuenta Google de administrador en la web o usa ADMIN_PASSWORD.",
  };
}
