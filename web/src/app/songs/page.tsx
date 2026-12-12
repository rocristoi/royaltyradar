import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ApiDown, DataTable, Fallback, Loading, Money, ScreenTitle } from "@/components/ui";
import { api, attempt } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("songs") };
}

/** The whole catalogue, by money blocked. Reached from a song, not from the tabs. */
export default function SongsPage() {
  const t = useTranslations("songs");
  return (
    <div className="pt-2 md:pt-10">
      <ScreenTitle>{t("title")}</ScreenTitle>
      <Loading fallback={<Fallback className="min-h-[40vh]" />}>
        <Songs />
      </Loading>
    </div>
  );
}

async function Songs() {
  const [[data, error], t] = await Promise.all([attempt(api.songs()), getTranslations("songs")]);
  if (error) return <ApiDown message={error.message} />;
  const songs = [...data.songs].sort((a, b) => b.blocked_eur - a.blocked_eur || a.song_id.localeCompare(b.song_id));
  if (songs.length === 0) {
    return (
      <p className="mt-8 text-gray">
        {t("empty")}{" "}
        <Link href="/import" className="text-bone underline underline-offset-4">
          {t("importLink")}
        </Link>
        .
      </p>
    );
  }
  return (
    <div className="mt-10">
      <p className="m-0 mb-5 text-[15px] text-gray">{t("count", { count: songs.length })}</p>
      <DataTable minWidth={760}>
        <thead>
          <tr>
            <th scope="col">{t("columns.title")}</th>
            <th scope="col">{t("columns.artists")}</th>
            <th scope="col" className="text-right">
              {t("columns.writers")}
            </th>
            <th scope="col" className="text-right">
              {t("columns.issues")}
            </th>
            <th scope="col" className="text-right">
              {t("columns.blocked")}
            </th>
          </tr>
        </thead>
        <tbody>
          {songs.map((song) => (
            <tr key={song.song_id} className="relative hover:[&_td]:bg-step-1">
              <td data-primary>
                <Link
                  href={`/songs/${encodeURIComponent(song.song_id)}`}
                  transitionTypes={["nav-forward"]}
                  className="text-[15px] font-bold after:absolute after:inset-0 after:content-['']"
                >
                  {song.title}
                </Link>
                <span className="ml-2 font-mono text-xs text-gray-dim">{song.song_id}</span>
              </td>
              <td data-label={t("columns.artists")} className="text-gray">
                {song.artists}
              </td>
              <td data-label={t("columns.writers")} className="num text-right">
                {song.writers}
              </td>
              <td data-label={t("columns.issues")} className={`num text-right ${song.issues ? "" : "text-gray-dim"}`}>
                {song.issues || "—"}
              </td>
              <td data-label={t("columns.blocked")} className="text-right">
                {song.blocked_eur ? <Money value={song.blocked_eur} className="text-[24px]" /> : <span className="text-gray-dim">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  );
}
