import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApiDown, DataTable, Fallback, Money, ScreenTitle } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt } from "@/lib/labels";

export const metadata: Metadata = { title: "Piese" };

/** The whole catalogue, by money blocked. Reached from a song, not from the tabs. */
export default function SongsPage() {
  return (
    <div className="pt-2 md:pt-10">
      <ScreenTitle>Piese</ScreenTitle>
      <Suspense fallback={<Fallback className="min-h-[40vh]" />}>
        <Songs />
      </Suspense>
    </div>
  );
}

async function Songs() {
  const [data, error] = await attempt(api.songs());
  if (error) return <ApiDown message={error.message} />;
  const songs = [...data.songs].sort((a, b) => b.blocked_eur - a.blocked_eur || a.song_id.localeCompare(b.song_id));
  if (songs.length === 0) {
    return (
      <p className="mt-8 text-gray">
        Catalogul e gol.{" "}
        <Link href="/import" className="text-bone underline underline-offset-4">
          Importă fișierele
        </Link>
        .
      </p>
    );
  }
  return (
    <div className="mt-10">
      <p className="m-0 mb-5 text-[15px] text-gray">{formatInt(songs.length)} piese în catalog.</p>
      <DataTable minWidth={760}>
        <thead>
          <tr>
            <th scope="col">Titlu</th>
            <th scope="col">Artiști</th>
            <th scope="col" className="text-right">
              Autori
            </th>
            <th scope="col" className="text-right">
              Probleme
            </th>
            <th scope="col" className="text-right">
              Blocat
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
              <td data-label="Artiști" className="text-gray">
                {song.artists}
              </td>
              <td data-label="Autori" className="num text-right">
                {song.writers}
              </td>
              <td data-label="Probleme" className={`num text-right ${song.issues ? "" : "text-gray-dim"}`}>
                {song.issues || "—"}
              </td>
              <td data-label="Blocat" className="text-right">
                {song.blocked_eur ? <Money value={song.blocked_eur} className="text-[24px]" /> : <span className="text-gray-dim">—</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  );
}
