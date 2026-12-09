"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Heart, Sparkles, Puzzle, CheckCircle2 } from "lucide-react";
import { supabase, type Sticker } from "@/lib/supabase";
import { useAuthFavorites } from "@/components/AuthFavoritesProvider";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { StickerCard } from "@/components/StickerCard";

export default function FavoritosPage() {
  const { user, loading, favoriteIds, authError } = useAuthFavorites();
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [fetching, setFetching] = useState(false);
  const [extStatus, setExtStatus] = useState<"idle" | "synced" | "missing">("idle");

  useEffect(() => {
    const onMsg = (event: MessageEvent) => {
      if (event.source !== window) return;
      if (event.data?.type === "AUDIOSTICKERS_AUTH_SYNC_ACK") {
        setExtStatus("synced");
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      window.postMessage(
        {
          type: "AUDIOSTICKERS_AUTH_SYNC",
          accessToken: token,
          email: user.email || "",
          apiBase: window.location.origin,
        },
        window.location.origin
      );
    });
  }, [user]);

  useEffect(() => {
    if (!user || !supabase) {
      setStickers([]);
      return;
    }
    const ids = Array.from(favoriteIds);
    if (ids.length === 0) {
      setStickers([]);
      return;
    }
    let active = true;
    setFetching(true);
    supabase
      .from("stickers")
      .select("*")
      .in("id", ids)
      .eq("is_published", true)
      .then(({ data }) => {
        if (!active) return;
        setStickers((data as Sticker[]) || []);
        setFetching(false);
      });
    return () => {
      active = false;
    };
  }, [user, favoriteIds]);

  async function syncToExtension() {
    if (!supabase || !user) return;
    setExtStatus("idle");
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;

    let acked = false;
    const onAck = (e: MessageEvent) => {
      if (e.source === window && e.data?.type === "AUDIOSTICKERS_AUTH_SYNC_ACK") {
        acked = true;
        setExtStatus("synced");
        window.removeEventListener("message", onAck);
      }
    };
    window.addEventListener("message", onAck);

    window.postMessage(
      {
        type: "AUDIOSTICKERS_AUTH_SYNC",
        accessToken: token,
        email: user.email || "",
        apiBase: window.location.origin,
      },
      window.location.origin
    );

    setTimeout(() => {
      window.removeEventListener("message", onAck);
      if (!acked) setExtStatus("missing");
    }, 1000);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-2">
            <ArrowLeft className="h-4 w-4" /> Volver al catálogo
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white flex items-center gap-2">
            <Heart className="h-6 w-6 text-rose-500 fill-current" />
            Mis Stickers Favoritos
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Sincronizados con tu cuenta de Google para enviarlos al contacto que elijas desde la extensión de WhatsApp Web.
          </p>
        </div>

        <Link
          href="/extension"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25 transition"
        >
          <Puzzle className="h-4 w-4" />
          Guía de la Extensión
        </Link>
      </div>

      {authError && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          {authError}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
          Cargando tu sesión...
        </div>
      ) : !user ? (
        <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-zinc-900/80 p-8 text-center space-y-4">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <Heart className="h-6 w-6 fill-current" />
          </span>
          <h2 className="text-lg font-bold text-white">Inicia sesión con Google</h2>
          <p className="text-xs sm:text-sm text-zinc-400">
            Regístrate en un clic con Google para guardar tus stickers favoritos y sincronizarlos con la extensión de WhatsApp Web.
          </p>
          <GoogleSignInButton />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#25D366]/30 bg-[#25D366]/10 p-4">
            <div className="space-y-1 text-xs text-emerald-100">
              <strong className="text-sm text-white block">
                Cuenta conectada: {user.email}
              </strong>
              <span>
                Pulsa el botón para enviar tu sesión de Google a la extensión de Chrome y mostrar tus favoritos dentro de WhatsApp Web.
              </span>
            </div>

            <button
              type="button"
              onClick={syncToExtension}
              className="inline-flex items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-bold text-black hover:bg-[#1fc25c] transition"
            >
              {extStatus === "synced" ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  ¡Extensión conectada!
                </>
              ) : (
                <>
                  <Puzzle className="h-4 w-4" />
                  Conectar con Extensión Chrome
                </>
              )}
            </button>
          </div>

          {extStatus === "missing" && (
            <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-200">
              No detectamos la extensión instalada en este navegador.{" "}
              <Link href="/extension" className="underline font-semibold text-white">
                Mira aquí cómo instalarla en 1 minuto
              </Link>{" "}
              y luego recarga esta página.
            </div>
          )}

          {fetching ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-10 text-center text-sm text-zinc-400">
              Cargando tus favoritos...
            </div>
          ) : stickers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-10 text-center space-y-3">
              <Sparkles className="mx-auto h-8 w-8 text-zinc-500" />
              <p className="text-sm font-semibold text-white">Todavía no guardaste stickers favoritos</p>
              <p className="text-xs text-zinc-400">
                Toca el corazón ❤️ en cualquier sticker del catálogo para agregarlo aquí.
              </p>
              <Link
                href="/"
                className="inline-block rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-black hover:bg-[#1fc25c] transition"
              >
                Explorar stickers
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {stickers.map((s) => (
                <StickerCard key={s.id} sticker={s} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
