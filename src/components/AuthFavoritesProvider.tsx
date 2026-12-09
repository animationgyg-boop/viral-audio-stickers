"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { Heart, LogIn, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface AuthFavoritesContextValue {
  user: User | null;
  loading: boolean;
  favoriteIds: Set<string>;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  toggleFavorite: (stickerId: string) => Promise<void>;
  openLoginPrompt: () => void;
}

const AuthFavoritesContext = createContext<AuthFavoritesContextValue | null>(null);

export function AuthFavoritesProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [authError, setAuthError] = useState("");

  const loadFavorites = useCallback(async (userId: string) => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("user_favorites")
      .select("sticker_id")
      .eq("user_id", userId);

    if (error) {
      if (/relation|does not exist/i.test(error.message)) {
        setAuthError("Falta ejecutar supabase/migration_v3_auth_favorites.sql en Supabase.");
      }
      return;
    }
    setAuthError("");
    setFavoriteIds(new Set((data || []).map((row) => String(row.sticker_id))));
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      setLoading(false);
      if (sessionUser) {
        loadFavorites(sessionUser.id);
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        setLoginModalOpen(false);
        loadFavorites(nextUser.id);
      } else {
        setFavoriteIds(new Set());
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadFavorites]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) {
      setAuthError("Supabase no está configurado.");
      return;
    }
    setAuthError("");
    const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      setAuthError(
        error.message.includes("provider")
          ? "Activa el proveedor Google en Supabase (Authentication → Providers → Google)."
          : error.message
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setFavoriteIds(new Set());
  }, []);

  const toggleFavorite = useCallback(
    async (stickerId: string) => {
      if (!user) {
        setLoginModalOpen(true);
        return;
      }
      if (!supabase) return;

      const exists = favoriteIds.has(stickerId);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (exists) next.delete(stickerId);
        else next.add(stickerId);
        return next;
      });

      if (exists) {
        const { error } = await supabase
          .from("user_favorites")
          .delete()
          .eq("user_id", user.id)
          .eq("sticker_id", stickerId);
        if (error) {
          setFavoriteIds((prev) => new Set(prev).add(stickerId));
          setAuthError(error.message);
        }
      } else {
        const { error } = await supabase
          .from("user_favorites")
          .insert({ user_id: user.id, sticker_id: stickerId });
        if (error) {
          setFavoriteIds((prev) => {
            const rollback = new Set(prev);
            rollback.delete(stickerId);
            return rollback;
          });
          setAuthError(error.message);
        }
      }
    },
    [user, favoriteIds]
  );

  const value = useMemo(
    () => ({
      user,
      loading,
      favoriteIds,
      authError,
      signInWithGoogle,
      signOut,
      toggleFavorite,
      openLoginPrompt: () => setLoginModalOpen(true),
    }),
    [user, loading, favoriteIds, authError, signInWithGoogle, signOut, toggleFavorite]
  );

  return (
    <AuthFavoritesContext.Provider value={value}>
      {children}

      {loginModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setLoginModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/15 bg-zinc-900 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                  <Heart className="h-5 w-5 fill-current" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-white">
                    Guarda tus Favoritos con Google
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Inicia sesión para sincronizar tus stickers entre celular y PC y enviarlos luego por la extensión.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLoginModalOpen(false)}
                aria-label="Cerrar"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={signInWithGoogle}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-zinc-900 hover:bg-zinc-200 transition"
            >
              <LogIn className="h-4 w-4" />
              Continuar con Google
            </button>
          </div>
        </div>
      )}
    </AuthFavoritesContext.Provider>
  );
}

export function useAuthFavorites() {
  const ctx = useContext(AuthFavoritesContext);
  if (!ctx) {
    throw new Error("useAuthFavorites debe usarse dentro de AuthFavoritesProvider");
  }
  return ctx;
}
