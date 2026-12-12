import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ApiDown, Card, PageHeader, Skeleton, StatTile, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt, MATCH_METHODS } from "@/lib/labels";
import type { MatchLink, MatchMethod } from "@/lib/types";
import { Country } from "@/components/flag";

export const metadata: Metadata = { title: "Potriviri AI" };

export default function MatchesPage() {
  return (
    <>
      <PageHeader
        title="Potriviri AI"
        description="Cum am legat fiecare rând raportat de piesa din catalog: întâi după coduri (ISRC, ISWC), apoi după titluri asemănătoare, iar cazurile neclare le-a decis Claude, cu motivul scris."
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Matches />
      </Suspense>
    </>
  );
}

const BADGE: Record<MatchMethod, string> = {
  isrc: "border-border text-muted",
  iswc: "border-border text-muted",
  title: "border-series/40 text-series",
  llm: "border-good/50 text-good",
  none: "border-serious/50 text-serious",
};

function Method({ method }: { method: MatchMethod }) {
  return (
    <span className={`inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${BADGE[method]}`}>
      {MATCH_METHODS[method]}
    </span>
  );
}

async function Matches() {
  const [list, error] = await attempt(api.matches());
  if (error) return <ApiDown message={error.message} />;
  const stats = list.stats;
  const sum = (m: MatchMethod) => (stats ? stats.usage[m] + stats.registrations[m] : 0);
  const groups: { title: string; hint: string; rows: MatchLink[] }[] = [
    { title: "Decise de Claude", hint: "titluri neclare: aceeași operă sau alta?", rows: list.matches.filter((m) => m.match_method === "llm") },
    { title: "Rămase nepotrivite", hint: "ce nu se leagă de nicio piesă: black box", rows: list.matches.filter((m) => m.match_method === "none") },
    { title: "Titlu asemănător", hint: "versiuni, feat., majuscule, diacritice, greșeli de tipar", rows: list.matches.filter((m) => m.match_method === "title") },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="După coduri" value={formatInt(sum("isrc") + sum("iswc"))} hint="ISRC sau ISWC identic" />
        <StatTile label="Titlu asemănător" value={formatInt(sum("title"))} hint="rapidfuzz, peste prag" />
        <StatTile label="Decise de Claude" value={formatInt(sum("llm"))} hint="legate din cazurile neclare" />
        <StatTile label="Nepotrivite" value={formatInt(sum("none"))} hint="inclusiv cele respinse de Claude" />
      </div>

      {groups.map((g) => (
        <Card key={g.title} title={<span>{g.title} <span className="font-normal text-muted">· {g.rows.length} · {g.hint}</span></span>}>
          {g.rows.length === 0 ? (
            <p className="text-sm text-muted">Niciun rând.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>Raportat</th>
                  <th>Țara</th>
                  <th>Piesa din catalog</th>
                  <th className="text-right">Scor titlu</th>
                  <th>De ce</th>
                </tr>
              </thead>
              <tbody>
                {g.rows.map((m) => (
                  <tr key={`${m.kind}-${m.item_id}`} className="align-top">
                    <td>
                      <div className="font-medium">„{m.title}”</div>
                      <div className="text-xs text-muted">
                        {m.kind === "usage" ? `raport DSP · ${formatInt(m.streams ?? 0)} ascultări` : `înregistrare ${m.society}`}
                      </div>
                    </td>
                    <td className="whitespace-nowrap">
                      <Country code={m.territory} />
                    </td>
                    <td>
                      {m.song_id ? (
                        <Link href={`/songs/${encodeURIComponent(m.song_id)}`} className="hover:underline">
                          {m.song_title}
                        </Link>
                      ) : m.candidates[0] && m.match_reason.startsWith("Claude") ? (
                        <span className="text-muted">nu „{m.candidates[0].title}”</span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                      <div className="mt-1">
                        <Method method={m.match_method} />
                      </div>
                    </td>
                    <td className="tabular text-right">{Math.round(m.match_score)}</td>
                    <td className="max-w-md text-sm text-muted">{m.match_reason}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      ))}
    </div>
  );
}
