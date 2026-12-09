"use client";

import { useEffect, useRef } from "react";
import { useAuthFavorites } from "./AuthFavoritesProvider";

export function GoogleSignInButton() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { initGoogleButton, gsiReady } = useAuthFavorites();

  useEffect(() => {
    if (!gsiReady || !containerRef.current) return;
    initGoogleButton(containerRef.current);
  }, [gsiReady, initGoogleButton]);

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div ref={containerRef} className="min-h-[44px] flex items-center justify-center w-full" />
      {!gsiReady && (
        <span className="text-xs text-zinc-400">Cargando botón seguro de Google...</span>
      )}
    </div>
  );
}
