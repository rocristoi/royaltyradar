import Link from "next/link";
import { Suspense } from "react";

import { Country } from "@/components/flag";
import { GlobeHero } from "@/components/globe-hero";
import CountUp from "@/components/reactbits/CountUp";
import SplitText from "@/components/reactbits/SplitText";
import { ApiDown, Card, PendingNotice, SeverityBadge, Skeleton, StatTile, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatEur, formatRate } from "@/lib/labels";

export default function MapPage() {
  return (
    <Suspense fallback={<OverviewSkeleton />}>
      <Overview />
    </Suspense>
  );
}

async function Overview() {
  const [[overview, error], [list]] = await Promise.all([attempt(api.overview()), attempt(api.issues())]);
  if (error) return <ApiDown message={error.message} />;

  const { dataset, settings } = overview;
  const byTerritory = overview.territories
    .map((t) => overview.by_territory.find((r) => r.territory === t) ?? { territory: t, blocked_eur: 0, issues: 0, songs: 0 })
    .sort((a, b) => b.blocked_eur - a.blocked_eur);
  const top = list?.issues.slice(0, 5) ?? [];
  const ready = !overview.pending;

  const headline = (
    <header>
      <p className="text-xs font-medium uppercase tracking-wide text-muted">Bani câștigați de autori, neplătiți</p>
      {ready && overview.headline ? (
        <SplitText
          key={overview.headline}
          text={overview.headline}
          tag="h1"
          textAlign="center"
          splitType="words"
          effect="rise"
          trigger="load"
          className="mx-auto mt-3 max-w-3xl text-3xl font-semibold tracking-tight md:text-[2.6rem] md:leading-[1.1]"
        />
      ) : (
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">Bani blocați pe fiecare țară</h1>
      )}
      <p className="mx-auto mt-3 max-w-lg text-sm text-muted">
        Piese ascultate într-o țară, dar neînregistrate sau înregistrate greșit la societatea de gestiune de acolo.
      </p>
    </header>
  );

  return (
    <div className="space-y-10">
      {overview.pending && <PendingNotice step={overview.pending} />}

      {ready ? (
        <GlobeHero rows={byTerritory} societies={overview.societies}>
          {headline}
        </GlobeHero>
      ) : (
        headline
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          label="Total blocat"
          value={ready ? <CountUp to={Math.round(overview.total_eur)} separator="." suffix=" €" duration={1.6} trigger="load" /> : "—"}
          hint="estimare, tarife pe țară (ipoteză)"
        />
        <StatTile
          label="Probleme"
          value={ready ? <CountUp to={overview.issue_count} duration={1.2} trigger="load" /> : "—"}
          hint={`în ${byTerritory.filter((r) => r.blocked_eur > 0).length} din ${overview.territories.length} țări`}
        />
        {overview.score ? (
          <StatTile
            label="Verificat pe cheie"
            value={`${overview.score.found} din ${overview.score.planted}`}
            hint="greșeli plantate, găsite automat"
          />
        ) : (
          <StatTile label="Piese în catalog" value={dataset.songs} hint={`sursa ${dataset.source}`} />
        )}
        <StatTile
          label="Black box"
          value={ready ? <CountUp to={overview.unmatched_streams} separator="." duration={1.4} trigger="load" /> : "—"}
          hint="ascultări care nu se potrivesc cu nicio piesă din catalog"
        />
      </div>

      <Card
        title="Cele mai scumpe probleme"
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
                    <Link href={`/songs/${encodeURIComponent(issue.song_id)}`} className="font-medium hover:underline">
                      {issue.title}
                    </Link>
                    <div className="mt-1 text-xs text-muted">{issue.note}</div>
                  </td>
                  <td className="whitespace-nowrap text-sm">
                    <Country code={issue.territory} />
                  </td>
                  <td className="whitespace-nowrap">
                    <SeverityBadge severity={issue.severity} />
                    <div className="mt-1 text-xs text-muted">{ERROR_TYPES[issue.error_type]}</div>
                  </td>
                  <td className="tabular text-right font-medium">{formatEur(issue.blocked_eur)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <p className="text-xs text-muted">
        € blocați = ascultări × tarif mediu presupus pe țară (
        {overview.territories.map((t) => `${t} ${formatRate(settings.rates[t] ?? settings.rate_eur_per_stream)}`).join(" · ")}) ×
        cota care nu ajunge la autori. Tarifele sunt ipoteze, nu sume plătite. Fără ISWC sau cu alt titlu, presupunem
        că {settings.risk_missing_iswc}%, respectiv {settings.risk_title}% din bani sunt în risc.
      </p>
    </div>
  );
}

function OverviewSkeleton() {
  return (
    <div className="space-y-10">
      <Skeleton className="mx-auto h-24 max-w-3xl" />
      <Skeleton className="mx-auto aspect-square w-full max-w-[520px] rounded-full" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}
