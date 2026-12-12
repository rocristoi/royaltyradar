import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { MatchesScreen } from "@/components/matches-screen";
import { ApiDown, Fallback, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("matches") };
}

/** 05 · AI matches (Potriviri.dc.html): how every reported line was tied to a catalog song, and why. */
export default function MatchesPage() {
  return (
    <main className="rr-main pg-matches">
      <Suspense fallback={<Fallback className="min-h-[70vh]" />}>
        <MatchesLoaded />
      </Suspense>
    </main>
  );
}

async function MatchesLoaded() {
  const [[list, error], [overview]] = await Promise.all([attempt(api.matches()), attempt(api.overview())]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;
  return (
    <MatchesScreen
      matches={list.matches}
      stats={list.stats ?? null}
      reportedRows={overview?.dataset.counts.dsp_usage ?? null}
      issueCount={overview?.issue_count ?? 0}
      version={overview?.dataset.version ?? ""}
    />
  );
}
