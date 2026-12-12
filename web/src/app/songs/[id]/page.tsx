import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { SongScreen } from "@/components/song-screen";
import { ApiDown, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { rankIssues } from "@/lib/issues";
import { fixKey } from "@/lib/links";

// The page waits for its data before it slides in (the loading boundary is in the layout): the slide never
// shows a loader. Allowed to block, on purpose (lib/navigation.tsx).
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/songs/[id]">): Promise<Metadata> {
  return { title: decodeURIComponent((await params).id) };
}

/** 04 · One issue of a song and its request (Piesa.dc.html for a correction, Inregistrare.dc.html for a registration). */
export default function SongPage({ params, searchParams }: PageProps<"/songs/[id]">) {
  return (
    <main className="rr-main rr-main--detail pg-song">
      <SongLoaded params={params} searchParams={searchParams} />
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
