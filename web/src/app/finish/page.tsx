import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { FinishScreen } from "@/components/finish-screen";
import { ApiDown, Fallback, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("finish") };
}

/** 06 · Finish (Final.dc.html): Import again, where it started. The money that was blocked is now ink: ready to claim. */
export default function FinishPage() {
  return (
    <main className="rr-main pg-finish">
      <Suspense fallback={<Fallback className="min-h-[70vh]" />}>
        <FinishLoaded />
      </Suspense>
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
