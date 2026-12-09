"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Heart, LogIn, Sparkles } from "lucide-react";
import { supabase, type Sticker } from "@/lib/supabase";
import { useAuthFavorites } from "@/components/AuthFavoritesProvider";
import { StickerCard } from "@/components/StickerCard";

export default function FavoritosPage() {
  const { user, loading, favoriteIds, authError, signInWithGoogle } = useAuthFavorites();
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [fetching, setFetching] = useState(false);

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
            Sincronizados con tu cuenta de Google para usarlos desde tu celular o enviarlos desde la extensión en WhatsApp Web.
          </p>
        </div>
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
          <button
            type="button"
            onClick={signInWithGoogle}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-zinc-900 hover:bg-zinc-200 transition"
          >
            <LogIn className="h-4 w-4" />
            Continuar con Google
          </button>
        </div>
      ) : fetching ? (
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
        <>
          <div className="rounded-2xl border border-[#25D366]/25 bg-[#25D366]/10 p-4 text-xs text-emerald-100">
            <strong>Listo para Fase 2:</strong> estos {stickers.length} sticker(s) ya están guardados en tu cuenta ({user.email}) para sincronizarse con la extensión de envío en WhatsApp Web.
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {stickers.map((s) => (
              <StickerCard key={s.id} sticker={s} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
