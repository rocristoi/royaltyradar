import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { FinishScreen } from "@/components/finish-screen";
import { ApiDown, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";

// The page waits for its data before it slides in (the loading boundary is in the layout): the slide never
// shows a loader. Allowed to block, on purpose (lib/navigation.tsx).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("finish") };
}

/** 06 · Finish (Final.dc.html): Import again, where it started. The money that was blocked is now ink: ready to claim. */
export default function FinishPage() {
  return (
    <main className="rr-main pg-finish">
      <FinishLoaded />
    </main>
  );
}

async function FinishLoaded() {
  const [[list, error], [overview]] = await Promise.all([attempt(api.issues()), attempt(api.overview())]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;
  return (
    <FinishScreen
      rows={rankIssues(list.issues, overview)}
      territories={overview?.territories ?? [...new Set(list.issues.map((i) => i.territory))]}
      societies={overview?.societies ?? {}}
    />
  );
}
