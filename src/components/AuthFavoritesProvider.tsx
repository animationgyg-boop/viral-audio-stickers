"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/supabase-js";
import { Heart, ShieldCheck, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { GoogleSignInButton } from "./GoogleSignInButton";

interface GoogleCredentialResponse {
  credential: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    nonce?: string;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      locale?: string;
      width?: number;
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  "615763497235-5qla0mbjlhrq1t6o20mcm8s63pv1g7td.apps.googleusercontent.com";

async function generateNonce(): Promise<{ rawNonce: string; hashedNonce: string }> {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const rawNonce = btoa(String.fromCharCode(...bytes));
  const encoded = new TextEncoder().encode(rawNonce);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  const hashedNonce = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { rawNonce, hashedNonce };
}

interface AuthFavoritesContextValue {
  user: User | null;
  loading: boolean;
  gsiReady: boolean;
  favoriteIds: Set<string>;
  authError: string;
  signInWithGoogle: () => Promise<void>;
  initGoogleButton: (container: HTMLElement) => void;
  signOut: () => Promise<void>;
  toggleFavorite: (stickerId: string) => Promise<void>;
  openLoginPrompt: () => void;
}

const AuthFavoritesContext = createContext<AuthFavoritesContextValue | null>(null);

export function AuthFavoritesProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [gsiReady, setGsiReady] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [authError, setAuthError] = useState("");
  const nonceRef = useRef<string>("");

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
    const checkGsi = () => {
      if (typeof window !== "undefined" && window.google?.accounts?.id) {
        setGsiReady(true);
        return true;
      }
      return false;
    };
    if (!checkGsi()) {
      const id = setInterval(() => {
        if (checkGsi()) clearInterval(id);
      }, 250);
      return () => clearInterval(id);
    }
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

  const initGoogleButton = useCallback(async (container: HTMLElement) => {
    if (!window.google?.accounts?.id || !supabase) return;
    const { rawNonce, hashedNonce } = await generateNonce();
    nonceRef.current = rawNonce;

    window.google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashedNonce,
      use_fedcm_for_prompt: true,
      callback: async (response: GoogleCredentialResponse) => {
        if (!supabase) return;
        setAuthError("");
        const { error } = await supabase.auth.signInWithIdToken({
          provider: "google",
          token: response.credential,
          nonce: nonceRef.current,
        });
        if (error) {
          setAuthError(error.message);
        } else {
          setLoginModalOpen(false);
        }
      },
    });

    container.innerHTML = "";
    window.google.accounts.id.renderButton(container, {
      theme: "filled_black",
      size: "large",
      text: "continue_with",
      shape: "pill",
      locale: "es",
      width: 300,
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError("");
    setLoginModalOpen(true);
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
      gsiReady,
      favoriteIds,
      authError,
      signInWithGoogle,
      initGoogleButton,
      signOut,
      toggleFavorite,
      openLoginPrompt: () => setLoginModalOpen(true),
    }),
    [user, loading, gsiReady, favoriteIds, authError, signInWithGoogle, initGoogleButton, signOut, toggleFavorite]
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
                    Inicia sesión con Google
                  </h2>
                  <p className="text-xs text-zinc-400">
                    Guarda tus favoritos y sincronízalos directo desde AudioStickers.lat.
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

            <div className="py-1">
              <GoogleSignInButton />
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
              <ShieldCheck className="h-3.5 w-3.5 text-[#25D366]" />
              Inicio directo sin salir de AudioStickers.lat
            </div>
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
