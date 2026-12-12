import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { IssuesScreen } from "@/components/issues-screen";
import { ApiDown, Fallback, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("issues") };
}

/** 03 · Issues (Probleme.dc.html): every problem in one frosted card, ranked by money; "Fix" writes its request. */
export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <main className="rr-main pg-issues">
      <Suspense fallback={<Fallback className="min-h-[70vh]" />}>
        <IssuesLoaded searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function IssuesLoaded({ searchParams }: { searchParams: PageProps<"/issues">["searchParams"] }) {
  const territory = (await searchParams).territory;
  const [[list, error], [overview]] = await Promise.all([attempt(api.issues()), attempt(api.overview())]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;
  const territories = overview?.territories ?? [...new Set(list.issues.map((i) => i.territory))];
  return (
    <IssuesScreen
      rows={rankIssues(list.issues, overview)}
      territories={territories}
      societies={overview?.societies ?? {}}
      initialCountry={typeof territory === "string" && territories.includes(territory) ? territory : null}
    />
  );
}
