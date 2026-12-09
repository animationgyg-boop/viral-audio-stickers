import { fetchPublishedPacks, fetchPublishedStickers } from "@/lib/supabase";
import { CatalogClient } from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ stickers, fromSupabase, errorMessage }, packs] = await Promise.all([
    fetchPublishedStickers(),
    fetchPublishedPacks(),
  ]);

  return (
    <CatalogClient
      initialStickers={stickers}
      initialPacks={packs}
      fromSupabase={fromSupabase}
      errorMessage={errorMessage}
    />
  );
}
