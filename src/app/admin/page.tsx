"use client";

import { useState } from "react";
import Link from "next/link";
import { Lock, Save, Trash2, CheckCircle2, AlertTriangle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { STICKER_CATEGORIES, getPublicMediaUrl, type Sticker } from "@/lib/supabase";

interface EditableRow extends Sticker {
  saving?: boolean;
  saved?: boolean;
}

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsMigration, setNeedsMigration] = useState(false);
  const [rows, setRows] = useState<EditableRow[]>([]);

  async function loadStickers(pwd: string) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stickers", {
        headers: { "x-admin-password": pwd },
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Error de autenticación");
        setAuthed(false);
        return;
      }
      setAuthed(true);
      setNeedsMigration(Boolean(json.needsMigration));
      setRows(json.stickers || []);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }

  function updateLocal(id: string, patch: Partial<EditableRow>) {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch, saved: false } : r)));
  }

  async function saveRow(row: EditableRow) {
    updateLocal(row.id, { saving: true });
    setError("");
    try {
      const res = await fetch("/api/admin/stickers", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({
          id: row.id,
          title: row.title,
          category: row.category,
          is_premium: row.is_premium,
          is_published: row.is_published,
          price_cents: Number(row.price_cents || 0),
          whatsapp_delivery_url: row.whatsapp_delivery_url || "",
          checkout_url: row.checkout_url || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "No se pudo guardar");
        updateLocal(row.id, { saving: false });
        return;
      }
      if (json.needsMigration) setNeedsMigration(true);
      if (json.warning) setError(json.warning);
      updateLocal(row.id, { ...json.sticker, saving: false, saved: true });
    } catch (err) {
      setError(String(err));
      updateLocal(row.id, { saving: false });
    }
  }

  async function deleteRow(id: string, title: string) {
    if (!confirm(`¿Eliminar "${title}" del catálogo?`)) return;
    const res = await fetch(`/api/admin/stickers?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { "x-admin-password": password },
    });
    if (res.ok) {
      setRows((prev) => prev.filter((r) => r.id !== id));
    }
  }

  if (!authed) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-3xl border border-white/10 bg-zinc-900/80 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600/20 text-violet-300">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-lg font-bold text-white">Panel Administrador</h1>
              <p className="text-xs text-zinc-400">Solo tú gestionas categorías, precios y enlaces WhatsApp</p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadStickers(password);
            }}
            className="space-y-4"
          >
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña de ADMIN_PASSWORD"
              className="w-full rounded-xl border border-white/15 bg-black/50 px-4 py-2.5 text-sm text-white focus:border-[#25D366] focus:outline-none"
              required
            />
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#25D366] py-2.5 text-sm font-bold text-black hover:bg-[#1fc25c] transition disabled:opacity-50"
            >
              {loading ? "Verificando..." : "Entrar al panel"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white mb-2">
            <ArrowLeft className="h-3.5 w-3.5" /> Ver tienda pública
          </Link>
          <h1 className="text-2xl font-extrabold text-white">Gestión de Stickers (Gratis vs De Paga)</h1>
          <p className="text-xs text-zinc-400">
            Cambia la categoría, marca si es Gratis o VIP (De paga), define el precio y pega el enlace de tu Canal/Chat de WhatsApp donde subiste el sticker con tu extensión.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadStickers(password)}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-white hover:bg-white/10"
        >
          Recargar lista
        </button>
      </div>

      {needsMigration && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Falta ejecutar la migración v2 en Supabase SQL Editor para guardar precios y enlaces por sticker:
          </div>
          <pre className="overflow-x-auto rounded-lg bg-black/50 p-3 text-[11px] text-zinc-200">
{`alter table public.stickers
  add column if not exists price_cents integer not null default 0,
  add column if not exists whatsapp_delivery_url text,
  add column if not exists checkout_url text;`}
          </pre>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-4 text-xs text-zinc-300 space-y-1">
        <strong className="text-white">Subir nuevo video desde tu PC (automatizado):</strong>
        <code className="block overflow-x-auto rounded-lg bg-black/60 p-2.5 text-[#25D366]">
          npm run sticker:publish -- --input &quot;video.mp4&quot; --title &quot;Mi Sticker&quot; --category memes --tags &quot;meme,viral&quot; --wa-url &quot;https://whatsapp.com/channel/...&quot;
        </code>
      </div>

      <div className="space-y-4">
        {rows.map((row) => (
          <div
            key={row.id}
            className="grid gap-4 rounded-2xl border border-white/10 bg-zinc-900/70 p-4 md:grid-cols-[96px_1fr]"
          >
            <div className="aspect-square w-24 overflow-hidden rounded-xl bg-black/60 border border-white/10">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getPublicMediaUrl(row.thumb_path)}
                alt={row.title}
                className="h-full w-full object-contain"
              />
            </div>

            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] text-zinc-400">Título</span>
                  <input
                    type="text"
                    value={row.title}
                    onChange={(e) => updateLocal(row.id, { title: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Categoría</span>
                  <select
                    value={row.category || "viral"}
                    onChange={(e) => updateLocal(row.id, { category: e.target.value })}
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white"
                  >
                    {STICKER_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Tipo (Gratis / De paga)</span>
                  <select
                    value={row.is_premium ? "vip" : "free"}
                    onChange={(e) => {
                      const vip = e.target.value === "vip";
                      updateLocal(row.id, {
                        is_premium: vip,
                        price_cents: vip ? row.price_cents || 199 : 0,
                      });
                    }}
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white"
                  >
                    <option value="free">Gratis</option>
                    <option value="vip">De paga (VIP)</option>
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Precio (centavos USD, ej: 199 = $1.99)</span>
                  <input
                    type="number"
                    min={0}
                    value={row.price_cents || 0}
                    disabled={!row.is_premium}
                    onChange={(e) => updateLocal(row.id, { price_cents: Number(e.target.value) || 0 })}
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white disabled:opacity-40"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Enlace WhatsApp (Canal/Mensaje donde lo enviaste)</span>
                  <input
                    type="url"
                    value={row.whatsapp_delivery_url || ""}
                    onChange={(e) => updateLocal(row.id, { whatsapp_delivery_url: e.target.value })}
                    placeholder="https://whatsapp.com/channel/..."
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] text-zinc-400">Enlace de pago (solo si es De paga / VIP)</span>
                  <input
                    type="url"
                    value={row.checkout_url || ""}
                    disabled={!row.is_premium}
                    onChange={(e) => updateLocal(row.id, { checkout_url: e.target.value })}
                    placeholder="https://paypal.me/... o Stripe"
                    className="w-full rounded-lg border border-white/10 bg-black/50 px-3 py-1.5 text-sm text-white disabled:opacity-40"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-3 text-xs text-zinc-400">
                  <span>Slug: {row.slug}</span>
                  <span>▶ {row.plays_count} · 📲 {row.downloads_count}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => updateLocal(row.id, { is_published: !row.is_published })}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                      row.is_published
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-zinc-700 text-zinc-300"
                    }`}
                  >
                    {row.is_published ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {row.is_published ? "Publicado" : "Oculto"}
                  </button>

                  <button
                    type="button"
                    onClick={() => saveRow(row)}
                    disabled={row.saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#1fc25c] disabled:opacity-50"
                  >
                    {row.saved ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />}
                    {row.saving ? "Guardando..." : row.saved ? "Guardado" : "Guardar"}
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteRow(row.id, row.title)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
