import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApiDown, Card, PageHeader, Skeleton, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatEur, formatInt } from "@/lib/labels";

export const metadata: Metadata = { title: "Piese" };

export default function SongsPage() {
  return (
    <>
      <PageHeader title="Piese" description="Catalogul: adevărul despre fiecare piesă, sortat după banii blocați. Alege una pentru comparația pe țări și „Rezolvă”." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Songs />
      </Suspense>
    </>
  );
}

async function Songs() {
  const [data, error] = await attempt(api.songs());
  if (error) return <ApiDown message={error.message} />;
  const songs = [...data.songs].sort((a, b) => b.blocked_eur - a.blocked_eur || a.song_id.localeCompare(b.song_id));

  return (
    <Card title={`${formatInt(data.songs.length)} piese`}>
      {data.songs.length === 0 ? (
        <p className="text-sm text-muted">
          Catalogul e gol. <Link href="/import" className="text-text underline">Importă CSV-urile</Link>.
        </p>
      ) : (
        <Table>
          <thead>
            <tr>
              <th>ID</th>
              <th>Titlu</th>
              <th>Artiști</th>
              <th className="text-right">Autori</th>
              <th className="text-right">Probleme</th>
              <th className="text-right">€ blocați</th>
            </tr>
          </thead>
          <tbody>
            {songs.map((song) => (
              <tr key={song.song_id} className="hover:bg-surface-2/50">
                <td className="font-mono text-xs text-muted">{song.song_id}</td>
                <td>
                  <Link href={`/songs/${encodeURIComponent(song.song_id)}`} className="font-medium hover:underline">
                    {song.title}
                  </Link>
                </td>
                <td className="text-muted">{song.artists}</td>
                <td className="tabular text-right">{song.writers}</td>
                <td className={`tabular text-right ${song.issues ? "" : "text-muted"}`}>{song.issues || "—"}</td>
                <td className="tabular text-right font-medium">{song.blocked_eur ? formatEur(song.blocked_eur) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
