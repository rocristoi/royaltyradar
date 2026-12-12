import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { SongScreen } from "@/components/song-screen";
import { ApiDown, Fallback, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";
import { fixKey } from "@/lib/links";

export async function generateMetadata({ params }: PageProps<"/songs/[id]">): Promise<Metadata> {
  return { title: decodeURIComponent((await params).id) };
}

/** 04 · One issue of a song and its request (Piesa.dc.html for a correction, Inregistrare.dc.html for a registration). */
export default function SongPage({ params, searchParams }: PageProps<"/songs/[id]">) {
  return (
    <main className="rr-main rr-main--detail pg-song">
      <Suspense fallback={<Fallback className="min-h-[70vh]" />}>
        <SongLoaded params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function SongLoaded({ params, searchParams }: { params: PageProps<"/songs/[id]">["params"]; searchParams: PageProps<"/songs/[id]">["searchParams"] }) {
  const id = decodeURIComponent((await params).id);
  const fix = (await searchParams).fix;
  const [[detail, error], [list], [overview], t] = await Promise.all([
    attempt(api.song(id)),
    attempt(api.issues()),
    attempt(api.overview()),
    getTranslations("song"),
  ]);
  if (error) {
    return error.status === 404 ? <p className="pt-10 text-gray">{t("notInCatalog", { id })}</p> : <ApiDown message={error.message} />;
  }
  if (list?.pending) return <PendingNotice step={list.pending} />;
  const rows = rankIssues(list?.issues ?? [], overview);
  const mine = rows.filter((r) => r.song_id === id);
  const issue = mine.find((i) => fixKey(i) === fix) ?? mine[0] ?? null;
  return (
    <SongScreen
      key={issue?.issue_id ?? id}
      detail={detail}
      issue={issue}
      rows={rows}
      rate={issue ? (overview?.settings.rates[issue.territory] ?? overview?.settings.rate_eur_per_stream ?? null) : null}
    />
  );
}
