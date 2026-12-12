import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ApiDown, Fallback } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatEur } from "@/lib/labels";
import { NavLink } from "@/lib/navigation";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("songs") };
}

/** The whole catalog, by money blocked. Reached by link, not from the nav. */
export default function SongsPage() {
  const t = useTranslations("songs");
  return (
    <main className="rr-main pg-plain">
      <div className="plain-head pt-[54px]">
        <h1 className="font-display hero-title m-0">{t("title")}</h1>
      </div>
      <Suspense fallback={<Fallback className="min-h-[40vh]" />}>
        <Songs />
      </Suspense>
    </main>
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
        <NavLink href="/" className="text-ink underline underline-offset-4">
          {t("importLink")}
        </NavLink>
        .
      </p>
    );
  }
  return (
    <section className="glass-card iss-list mt-10" aria-label={t("title")}>
      <p className="m-0 mb-5 text-[15px] text-gray">{t("count", { count: songs.length })}</p>
      <div className="overflow-x-auto">
        <table className="t" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              <th scope="col">{t("columns.title")}</th>
              <th scope="col">{t("columns.artists")}</th>
              <th scope="col" style={{ textAlign: "right" }}>
                {t("columns.writers")}
              </th>
              <th scope="col" style={{ textAlign: "right" }}>
                {t("columns.issues")}
              </th>
              <th scope="col" style={{ textAlign: "right" }}>
                {t("columns.blocked")}
              </th>
            </tr>
          </thead>
          <tbody>
            {songs.map((song) => (
              <tr key={song.song_id}>
                <td>
                  <NavLink href={`/songs/${encodeURIComponent(song.song_id)}`} className="dlink text-[15px] font-bold">
                    {song.title}
                  </NavLink>
                  <span className="num ml-2 text-xs text-gray-dim">{song.song_id}</span>
                </td>
                <td className="text-gray!">{song.artists}</td>
                <td className="num" style={{ textAlign: "right" }}>
                  {song.writers}
                </td>
                <td className="num" style={{ textAlign: "right" }}>
                  {song.issues || <span className="text-gray-dim">—</span>}
                </td>
                <td style={{ textAlign: "right" }}>
                  {song.blocked_eur ? <span className="font-display num iss-amt">{formatEur(song.blocked_eur)}</span> : <span className="text-gray-dim">—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
