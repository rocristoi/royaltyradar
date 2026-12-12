import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { MapScreen } from "@/components/map-screen";
import { ApiDown, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";

// The page waits for its data before it slides in (the loading boundary is in the layout): the slide never
// shows a loader. Allowed to block, on purpose (lib/navigation.tsx).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("map") };
}

/** 02 · Map (Harta.dc.html): Import mirrored. The blocked total on the right, the globe on the left, a card per country. */
export default function MapPage() {
  return (
    <main className="rr-main pg-map">
      <MapLoaded />
    </main>
  );
}

async function MapLoaded() {
  const [[overview, error], [list]] = await Promise.all([attempt(api.overview()), attempt(api.issues())]);
  if (error) return <ApiDown message={error.message} />;
  if (overview.pending) return <PendingNotice step={overview.pending} />;
  const rows = rankIssues(list?.issues ?? [], overview);
  return (
    <MapScreen
      rows={rows}
      territories={overview.territories}
      societies={overview.societies}
      rates={overview.settings.rates}
      defaultRate={overview.settings.rate_eur_per_stream}
      score={overview.score ? { found: overview.score.found, planted: overview.score.planted } : null}
    />
  );
}
