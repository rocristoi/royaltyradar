import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApiDown, Card, PageHeader, Skeleton, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt } from "@/lib/labels";

export const metadata: Metadata = { title: "Piese" };

export default function SongsPage() {
  return (
    <>
      <PageHeader title="Piese" description="Catalogul: adevărul despre fiecare piesă. Alege una pentru comparația pe țări." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Songs />
      </Suspense>
    </>
  );
}

async function Songs() {
  const [data, error] = await attempt(api.songs());
  if (error) return <ApiDown message={error.message} />;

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
            </tr>
          </thead>
          <tbody>
            {data.songs.map((song) => (
              <tr key={song.song_id} className="hover:bg-surface-2/50">
                <td className="font-mono text-xs text-muted">{song.song_id}</td>
                <td>
                  <Link href={`/songs/${encodeURIComponent(song.song_id)}`} className="font-medium hover:underline">
                    {song.title}
                  </Link>
                </td>
                <td className="text-muted">{song.artists}</td>
                <td className="tabular text-right">{song.writers}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
