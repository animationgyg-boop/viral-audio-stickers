import { fetchPublishedStickers } from "@/lib/supabase";
import { CatalogClient } from "@/components/CatalogClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { stickers, fromSupabase, errorMessage } = await fetchPublishedStickers();

  return (
    <CatalogClient
      initialStickers={stickers}
      fromSupabase={fromSupabase}
      errorMessage={errorMessage}
    />
  );
}
