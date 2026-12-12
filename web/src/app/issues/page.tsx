import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { TopIssues } from "@/components/top-issues";
import { ApiDown, Card, PageHeader, PendingNotice, SeverityBadge, SeverityIcon, Skeleton, Table } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatEur, formatInt, SEVERITY } from "@/lib/labels";
import { TERRITORIES, type Severity } from "@/lib/types";
import { Country } from "@/components/flag";

export const metadata: Metadata = { title: "Top probleme" };

type Filters = { territory?: string; severity?: string };

export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <>
      <PageHeader
        title="Top probleme"
        description="Fiecare problemă: o piesă, o țară, un tip de greșeală, cu cauza în cuvinte simple. Sortate după câți bani aduce rezolvarea."
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Issues searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Issues({ searchParams }: { searchParams: PageProps<"/issues">["searchParams"] }) {
  const params = await searchParams;
  const filters: Filters = { territory: one(params.territory), severity: one(params.severity) };
  const [list, error] = await attempt(api.issues(filters));
  if (error) return <ApiDown message={error.message} />;

  const total = list.issues.reduce((sum, i) => sum + i.blocked_eur, 0);

  return (
    <div className="space-y-6">
      {list.pending && <PendingNotice step={list.pending} />}

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        {list.issues.length > 0 && (
          <a
            href={`/api/corrections${filters.territory ? `?territory=${filters.territory}` : ""}`}
            download
            className="order-last ml-auto rounded-lg border border-border px-3 py-1.5 text-xs text-text transition-colors hover:bg-surface-2"
          >
            <span className="inline-flex items-center gap-1.5">
              ↓ Toate corecturile
              {filters.territory && (
                <>
                  · <Country code={filters.territory} size="xs" />
                </>
              )}{" "}
              (.zip)
            </span>
          </a>
        )}
        <FilterGroup label="Țara" param="territory" filters={filters} options={TERRITORIES.map((t) => [t, <Country key={t} code={t} size="xs" />])} />
        <FilterGroup
          label="Gravitate"
          param="severity"
          filters={filters}
          options={(Object.keys(SEVERITY) as Severity[]).map((s) => [s, <SeverityChip key={s} severity={s} />])}
        />
      </div>

      {list.issues.length > 0 && (
        <section aria-label="Top 10 după bani">
          <h2 className="mb-3 text-sm font-medium">Top {Math.min(10, list.issues.length)} după bani</h2>
          <TopIssues key={`${filters.territory ?? ""}-${filters.severity ?? ""}`} issues={list.issues} />
        </section>
      )}

      <Card
        title={
          <span className="tabular">
            Toate · {formatInt(list.issues.length)} probleme · {formatEur(total)}
          </span>
        }
      >
        {list.issues.length === 0 ? (
          <p className="text-sm text-muted">
            {list.pending ? "Lista se umple după ce rulează diagnosticul." : "Nicio problemă pentru filtrele alese."}
          </p>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>Gravitate</th>
                <th>Piesă</th>
                <th>Țara</th>
                <th>Problema</th>
                <th className="text-right">Ascultări</th>
                <th className="text-right">Cotă lipsă</th>
                <th className="text-right">€ blocați</th>
              </tr>
            </thead>
            <tbody>
              {list.issues.map((issue) => (
                <tr key={`${issue.song_id}-${issue.territory}-${issue.error_type}`} className="hover:bg-surface-2/50">
                  <td>
                    <SeverityBadge severity={issue.severity} />
                  </td>
                  <td>
                    <Link href={`/songs/${encodeURIComponent(issue.song_id)}`} className="font-medium hover:underline">
                      {issue.title || issue.song_id}
                    </Link>
                    <div className="font-mono text-xs text-muted">{issue.song_id}</div>
                  </td>
                  <td className="whitespace-nowrap">
                    <Country code={issue.territory} />
                  </td>
                  <td>
                    {ERROR_TYPES[issue.error_type]}
                    {issue.note && <div className="mt-0.5 text-xs text-muted">{issue.note}</div>}
                  </td>
                  <td className="tabular text-right">{formatInt(issue.streams)}</td>
                  <td className="tabular text-right">{issue.missing_share_pct}%</td>
                  <td className="tabular text-right font-medium">{formatEur(issue.blocked_eur)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function SeverityChip({ severity }: { severity: Severity }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <SeverityIcon severity={severity} size={10} />
      {SEVERITY[severity].label}
    </span>
  );
}

function FilterGroup({
  label,
  param,
  filters,
  options,
}: {
  label: string;
  param: keyof Filters;
  filters: Filters;
  options: [string, React.ReactNode][];
}) {
  const href = (value?: string) => {
    const next = new URLSearchParams(
      Object.entries({ ...filters, [param]: value }).filter((e): e is [string, string] => Boolean(e[1])),
    );
    return next.size ? `/issues?${next}` : "/issues";
  };
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-xs transition-colors ${
      active ? "border-text/40 bg-surface-2 text-text" : "border-border text-muted hover:text-text"
    }`;

  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <span className="mr-1 text-xs text-muted">{label}</span>
      <Link href={href(undefined)} className={chip(!filters[param])}>
        Toate
      </Link>
      {options.map(([value, content]) => (
        <Link key={value} href={href(value)} className={chip(filters[param] === value)}>
          {content}
        </Link>
      ))}
    </div>
  );
}
