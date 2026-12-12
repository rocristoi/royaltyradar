import Link from "next/link";
import { Suspense } from "react";

import { TerritoryBars } from "@/components/territory-bars";
import { ApiDown, Card, PageHeader, PendingNotice, SeverityBadge, Skeleton, StatTile, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatEur, formatInt, formatRate, TERRITORY_NAMES } from "@/lib/labels";

export default function MapPage() {
  return (
    <>
      <PageHeader
        title="Bani blocați pe fiecare țară"
        description="Unde nu ajung drepturile de autor: piese ascultate într-o țară, dar neînregistrate sau înregistrate greșit la societatea de acolo."
      />
      <Suspense fallback={<OverviewSkeleton />}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  const [[overview, error], [list]] = await Promise.all([attempt(api.overview()), attempt(api.issues())]);
  if (error) return <ApiDown message={error.message} />;

  const { dataset, settings } = overview;
  const byTerritory = overview.territories
    .map(
      (t) =>
        overview.by_territory.find((r) => r.territory === t) ?? { territory: t, blocked_eur: 0, issues: 0 },
    )
    .sort((a, b) => b.blocked_eur - a.blocked_eur);
  const affected = byTerritory.filter((r) => r.blocked_eur > 0);
  const top = list?.issues.slice(0, 5) ?? [];

  return (
    <div className="space-y-6">
      {overview.pending && <PendingNotice step={overview.pending} />}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Total blocat"
          value={overview.pending === "diagnose" ? "—" : formatEur(overview.total_eur)}
          hint={`la ${formatRate(settings.rate_eur_per_stream)} / ascultare (ipoteză)`}
        />
        <StatTile label="Probleme" value={overview.pending === "diagnose" ? "—" : formatInt(overview.issue_count)} />
        <StatTile
          label="Țări afectate"
          value={overview.pending ? "—" : `${affected.length} / ${overview.territories.length}`}
          hint={affected.length ? affected.map((r) => r.territory).join(", ") : undefined}
        />
        <StatTile
          label="Piese în catalog"
          value={formatInt(dataset.songs)}
          hint={`${formatInt(dataset.counts.dsp_usage)} rânduri de ascultări · sursa ${dataset.source}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Pe țări, sortat după €" className="lg:col-span-3">
          {overview.pending ? (
            <p className="text-sm text-muted">Graficul apare după calculul totalurilor.</p>
          ) : (
            <TerritoryBars rows={byTerritory} />
          )}
        </Card>

        <Card
          title="Cele mai scumpe probleme"
          className="lg:col-span-2"
          actions={
            <Link href="/issues" className="text-xs text-muted hover:text-text">
              Toate →
            </Link>
          }
        >
          {top.length === 0 ? (
            <p className="text-sm text-muted">Nicio problemă găsită încă.</p>
          ) : (
            <Table>
              <tbody>
                {top.map((issue) => (
                  <tr key={`${issue.song_id}-${issue.territory}-${issue.error_type}`}>
                    <td>
                      <Link href={`/songs/${encodeURIComponent(issue.song_id)}`} className="hover:underline">
                        {issue.title || issue.song_id}
                      </Link>
                      <div className="mt-1 flex items-center gap-2 text-xs text-muted">
                        <SeverityBadge severity={issue.severity} />· {ERROR_TYPES[issue.error_type]} ·{" "}
                        {TERRITORY_NAMES[issue.territory] ?? issue.territory}
                      </div>
                    </td>
                    <td className="tabular text-right font-medium">{formatEur(issue.blocked_eur)}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card>
      </div>

      <p className="text-xs text-muted">
        € blocați = ascultări × tarif mediu presupus ({formatRate(settings.rate_eur_per_stream)}) × cota care nu ajunge la
        autori. Tariful este o ipoteză, nu o sumă plătită.
      </p>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-5">
        <Skeleton className="h-72 lg:col-span-3" />
        <Skeleton className="h-72 lg:col-span-2" />
      </div>
    </div>
  );
}
