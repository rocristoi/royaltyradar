import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/screen";
import { Suspense, ViewTransition } from "react";

import { ButtonLink, ChipLinks } from "@/components/controls";
import { Flag } from "@/components/flag";
import { ShareZip } from "@/components/share-zip";
import { ApiDown, DataTable, Fallback, Money, PendingNotice, SeverityBadge, SeverityIcon } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { fixHref } from "@/lib/links";
import { ERROR_TYPES, formatPct, formatEur, formatInt, formatRate, percent, plural, SEVERITY, TERRITORY_NAMES } from "@/lib/labels";
import type { Issue, Severity } from "@/lib/types";

export const metadata: Metadata = { title: "Top probleme" };

type Filters = { territory?: string; severity?: string; all?: string };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const issueKey = (i: Issue) => `${i.song_id}-${i.territory}-${i.error_type}`;

/** 03 · Top probleme: the most expensive problem first, then the rest by €. */
export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <Screen>
      <Suspense fallback={<Fallback />}>
        <Issues searchParams={searchParams} />
      </Suspense>
    </Screen>
  );
}

async function Issues({ searchParams }: { searchParams: PageProps<"/issues">["searchParams"] }) {
  const params = await searchParams;
  const filters: Filters = { territory: one(params.territory), severity: one(params.severity), all: one(params.all) };
  const [[list, error], [overview]] = await Promise.all([attempt(api.issues()), attempt(api.overview())]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;

  const all = [...list.issues].sort((a, b) => b.blocked_eur - a.blocked_eur);
  const totalAll = all.reduce((s, i) => s + i.blocked_eur, 0);
  const shown = all.filter(
    (i) => (!filters.territory || i.territory === filters.territory) && (!filters.severity || i.severity === filters.severity),
  );
  const total = shown.reduce((s, i) => s + i.blocked_eur, 0);
  const [top, ...rest] = shown;
  const LIMIT = 9;
  const visible = filters.all ? rest : rest.slice(0, LIMIT);
  const coveredTop10 = shown.slice(0, 10).reduce((s, i) => s + i.blocked_eur, 0);

  const href = (patch: Partial<Filters>) => {
    const next = new URLSearchParams(
      Object.entries({ ...filters, all: undefined, ...patch }).filter((e): e is [string, string] => Boolean(e[1])),
    );
    return next.size ? `/issues?${next}` : "/issues";
  };
  const territories = overview?.territories ?? [...new Set(all.map((i) => i.territory))];
  const rate = (t: string) => overview?.settings.rates[t] ?? overview?.settings.rate_eur_per_stream;

  if (!top) {
    return (
      <>
        <Filters filters={filters} href={href} all={all} territories={territories} />
        <p className="mt-10 text-gray">{all.length === 0 ? "Nicio problemă găsită." : "Nicio problemă pentru filtrele alese."}</p>
      </>
    );
  }

  const named = new Set<string>([top.song_id]);
  return (
    <>
      <article aria-label="Problema cu cea mai mare sumă" className="pt-2 md:pt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3.5">
            <SeverityBadge severity={top.severity} />
            <span className="text-sm text-gray">Cea mai mare sumă din {plural(shown.length, "problemă", "probleme")}</span>
          </div>
          <span className="inline-flex items-center gap-2 text-sm text-gray">
            <Flag code={top.territory} size="sm" decorative />
            {TERRITORY_NAMES[top.territory] ?? top.territory} · {top.society}
          </span>
        </div>

        <ViewTransition name={`song-${top.song_id}`} share="morph" default="none">
          <h1 className="font-display m-0 mt-7 text-[clamp(56px,12vw,196px)] tracking-[-0.015em] text-balance md:mt-9">
            <Link href={fixHref(top)} transitionTypes={["nav-forward"]}>{top.title}</Link>
          </h1>
        </ViewTransition>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-x-16 gap-y-8 border-t border-line pt-7 md:mt-10">
          <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-3">
            <p className="m-0 max-w-[620px] text-[20px] leading-snug md:text-[24px]">{top.note}</p>
            <p className="num m-0 text-sm text-gray">
              {ERROR_TYPES[top.error_type]}
              {top.streams > 0 && rate(top.territory) !== undefined
                ? ` · ${formatInt(top.streams)} ascultări × ${formatRate(rate(top.territory)!)}${top.missing_share_pct < 100 ? ` × ${formatPct(top.missing_share_pct)}` : ""}`
                : ""}
            </p>
          </div>
          <div className="flex flex-[1_1_320px] flex-wrap items-end justify-between gap-7 md:justify-end">
            <div className="flex flex-col gap-2 md:items-end">
              <Money value={top.blocked_eur} className="text-amount" />
              <span className="num text-sm text-gray">{percent(top.blocked_eur, totalAll)}% din suma blocată</span>
            </div>
            <ButtonLink href={fixHref(top)} variant="primary">
              Rezolvă
            </ButtonLink>
          </div>
        </div>
      </article>

      <section aria-label="Celelalte probleme" className="mt-16 md:mt-20">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-section m-0">{rest.length ? `Următoarele ${Math.min(visible.length, rest.length)}` : "Atât"}</h2>
          <Filters filters={filters} href={href} all={all} territories={territories} />
        </div>

        {visible.length > 0 && (
          <DataTable minWidth={1000}>
            <thead>
              <tr>
                <th scope="col" className="w-[5%]">
                  Nr.
                </th>
                <th scope="col" className="w-[27%]">
                  Piesă
                </th>
                <th scope="col" className="w-[12%]">
                  Țară
                </th>
                <th scope="col" className="w-[12%] text-right">
                  Ascultări
                </th>
                <th scope="col" className="w-[31%]">
                  Cauză
                </th>
                <th scope="col" className="w-[13%] text-right">
                  Blocat
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((issue, i) => {
                const title = (
                  <Link
                    href={fixHref(issue)} transitionTypes={["nav-forward"]}
                    className="text-[15px] font-bold underline decoration-gray-dim underline-offset-4 hover:decoration-bone after:absolute after:inset-0 after:content-['']"
                  >
                    {issue.title}
                  </Link>
                );
                const morph = !named.has(issue.song_id);
                named.add(issue.song_id);
                return (
                  <tr key={issueKey(issue)} className="relative hover:[&_td]:bg-step-1">
                    <td data-desktop className="num text-gray">{i + 2}</td>
                    <td data-primary>
                      <span className="flex items-center gap-3">
                        <span title={SEVERITY[issue.severity].label} className="inline-flex">
                          <SeverityIcon severity={issue.severity} />
                          <span className="sr-only">{SEVERITY[issue.severity].label}</span>
                        </span>
                        {morph ? (
                          <ViewTransition name={`song-${issue.song_id}`} share="morph" default="none">
                            {title}
                          </ViewTransition>
                        ) : (
                          title
                        )}
                      </span>
                    </td>
                    <td data-label="Țară" className="whitespace-nowrap">
                      {TERRITORY_NAMES[issue.territory] ?? issue.territory}
                      <span className="text-gray">, {issue.society}</span>
                    </td>
                    <td data-label="Ascultări" className="num text-right">
                      {issue.streams > 0 ? formatInt(issue.streams) : <span className="text-gray-dim">—</span>}
                    </td>
                    <td data-full className="leading-normal">
                      {issue.note || ERROR_TYPES[issue.error_type]}
                    </td>
                    <td data-label="Blocat" className="text-right">
                      <span className="flex flex-col items-end gap-0.5">
                        <Money value={issue.blocked_eur} className="text-[28px] leading-none" />
                        {issue.missing_share_pct < 100 && <span className="text-xs text-gray">{formatPct(issue.missing_share_pct)} din drepturi</span>}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
        )}

        <div className="mt-6 flex flex-col gap-5 border-t border-line pt-5 md:flex-row md:items-center md:justify-between">
          <p className="num m-0 text-[13px] text-gray">
            {shown.length > 10
              ? `Primele 10 acoperă ${percent(coveredTop10, total)}% din suma blocată${filters.territory || filters.severity ? " pentru filtrele alese" : ""}. Celelalte ${plural(shown.length - 10, "problemă", "probleme")} sunt sub ${formatEur(shown[9].blocked_eur)} fiecare.`
              : `${plural(shown.length, "problemă", "probleme")}, ${formatEur(total)} în total.`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {!filters.all && rest.length > LIMIT && (
              <ButtonLink href={`${href({})}${href({}).includes("?") ? "&" : "?"}all=1`} scroll={false}>
                Arată toate ({formatInt(shown.length)})
              </ButtonLink>
            )}
            <ShareZip territory={filters.territory} label={filters.territory ? `corecturile ${filters.territory} (.zip)` : "toate corecturile (.zip)"} />
          </div>
        </div>
      </section>
    </>
  );
}

function Filters({
  filters,
  href,
  all,
  territories,
}: {
  filters: Filters;
  href: (patch: Partial<Filters>) => string;
  all: Issue[];
  territories: string[];
}) {
  const withMoney = territories.filter((t) => all.some((i) => i.territory === t));
  const severities = (Object.keys(SEVERITY) as Severity[]).filter((s) => all.some((i) => i.severity === s));
  return (
    <div className="flex flex-col gap-2.5 md:items-end">
      <ChipLinks
        label="Filtru țară"
        items={[
          { href: href({ territory: undefined }), active: !filters.territory, content: "Toate țările", count: all.length },
          ...withMoney.map((t) => ({
            href: href({ territory: t }),
            active: filters.territory === t,
            content: (
              <>
                <Flag code={t} size="xs" decorative />
                {TERRITORY_NAMES[t] ?? t}
              </>
            ),
            count: all.filter((i) => i.territory === t).length,
          })),
        ]}
      />
      <ChipLinks
        label="Filtru gravitate"
        items={[
          { href: href({ severity: undefined }), active: !filters.severity, content: "Orice gravitate" },
          ...severities.map((s) => ({
            href: href({ severity: s }),
            active: filters.severity === s,
            content: (
              <>
                <SeverityIcon severity={s} size={10} />
                {SEVERITY[s].label}
              </>
            ),
            count: all.filter((i) => i.severity === s && (!filters.territory || i.territory === filters.territory)).length,
          })),
        ]}
      />
    </div>
  );
}
