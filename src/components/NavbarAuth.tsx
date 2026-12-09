"use client";

import Link from "next/link";
import { Heart, LogIn, LogOut } from "lucide-react";
import { useAuthFavorites } from "./AuthFavoritesProvider";

export function NavbarAuth() {
  const { user, loading, favoriteIds, signInWithGoogle, signOut } = useAuthFavorites();

  if (loading) {
    return (
      <span className="h-8 w-24 animate-pulse rounded-lg bg-white/10" aria-hidden="true" />
    );
  }

  if (!user) {
    return (
      <button
        type="button"
        onClick={signInWithGoogle}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs sm:text-sm font-semibold text-white hover:bg-white/20 transition"
      >
        <LogIn className="h-3.5 w-3.5" />
        Entrar con Google
      </button>
    );
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined)?.split(" ")[0] ||
    user.email?.split("@")[0] ||
    "Cuenta";
  const avatarUrl = user.user_metadata?.avatar_url as string | undefined;

  return (
    <div className="flex items-center gap-2">
      <Link
        href="/favoritos"
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs sm:text-sm font-semibold text-rose-200 hover:bg-rose-500/25 transition"
      >
        <Heart className="h-3.5 w-3.5 fill-current" />
        <span>Favoritos ({favoriteIds.size})</span>
      </Link>

      <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-zinc-200">
        {avatarUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt={displayName} className="h-5 w-5 rounded-full" />
        )}
        <span>{displayName}</span>
      </div>

      <button
        type="button"
        onClick={signOut}
        title="Cerrar sesión"
        className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
      >
        <LogOut className="h-4 w-4" />
      </button>
    </div>
  );
}
