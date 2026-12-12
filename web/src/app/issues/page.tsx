import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";

import { ChipLinks } from "@/components/controls";
import { Flag } from "@/components/flag";
import { RequestButton, RequestStatus } from "@/components/request-sheet";
import { Screen } from "@/components/screen";
import { SentCount } from "@/components/sent-count";
import { ShareZip } from "@/components/share-zip";
import { ApiDown, DataTable, Fallback, Loading, Money, PendingNotice, ScreenTitle, SeverityIcon } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { ERROR_TYPES, formatEur, formatInt, formatPct, percent, plural, SEVERITY, TERRITORY_NAMES } from "@/lib/labels";
import { fixHref } from "@/lib/links";
import type { Issue } from "@/lib/types";

export const metadata: Metadata = { title: "Issues" };

const SORTS = {
  blocked: { by: (a: Issue, b: Issue) => b.blocked_eur - a.blocked_eur },
  streams: { by: (a: Issue, b: Issue) => b.streams - a.streams || b.blocked_eur - a.blocked_eur },
  song: { by: (a: Issue, b: Issue) => a.title.localeCompare(b.title) },
  country: { by: (a: Issue, b: Issue) => a.territory.localeCompare(b.territory) || b.blocked_eur - a.blocked_eur },
} as const;
type Sort = keyof typeof SORTS;
const ASCENDING: Sort[] = ["song", "country"];

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** 03 · Issues: every problem in one table, ranked by money; each row can produce its request. */
export default function IssuesPage({ searchParams }: PageProps<"/issues">) {
  return (
    <Screen>
      <div className="pt-2 md:pt-10">
        <ScreenTitle>Issues</ScreenTitle>
        <Loading fallback={<Fallback />}>
          <Issues searchParams={searchParams} />
        </Loading>
      </div>
    </Screen>
  );
}

async function Issues({ searchParams }: { searchParams: PageProps<"/issues">["searchParams"] }) {
  const params = await searchParams;
  const territory = one(params.territory);
  const sortParam = one(params.sort);
  const sort: Sort = sortParam && sortParam in SORTS ? (sortParam as Sort) : "blocked";
  const [[list, error], [overview]] = await Promise.all([attempt(api.issues()), attempt(api.overview())]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;

  const all = list.issues;
  const totalAll = all.reduce((s, i) => s + i.blocked_eur, 0);
  const shown = all.filter((i) => !territory || i.territory === territory).sort(SORTS[sort].by);
  const total = shown.reduce((s, i) => s + i.blocked_eur, 0);
  const rank = new Map([...all].sort(SORTS.blocked.by).map((i, n) => [i, n + 1]));
  const territories = (overview?.territories ?? [...new Set(all.map((i) => i.territory))]).filter((t) => all.some((i) => i.territory === t));

  const href = (patch: { territory?: string | null; sort?: Sort }) => {
    const next = new URLSearchParams();
    const t = patch.territory === undefined ? territory : patch.territory;
    const s = patch.sort ?? sort;
    if (t) next.set("territory", t);
    if (s !== "blocked") next.set("sort", s);
    return next.size ? `/issues?${next}` : "/issues";
  };
  const head = (key: Sort, label: string, className = "") => {
    const on = sort === key;
    const asc = ASCENDING.includes(key);
    return (
      <th scope="col" className={className} aria-sort={on ? (asc ? "ascending" : "descending") : undefined}>
        <Link href={href({ sort: key })} scroll={false} className={`hover:text-bone ${on ? "text-bone" : ""}`}>
          {label}
          {on && <span aria-hidden> {asc ? "↑" : "↓"}</span>}
        </Link>
      </th>
    );
  };
  const named = new Set<string>();

  return (
    <>
      <p className="num m-0 mt-4 text-[15px] text-gray">
        {plural(shown.length, "issue", "issues")} · <span className="text-money">{formatEur(total)}</span> blocked
        {territory ? ` in ${TERRITORY_NAMES[territory] ?? territory} (${percent(total, totalAll)}% of all)` : ""}
        <SentCount refs={shown.map((i) => ({ song_id: i.song_id, territory: i.territory, error_type: i.error_type }))} />
      </p>

      <div className="mt-8 mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <ChipLinks
          label="Filter by country"
          items={[
            { href: href({ territory: null }), active: !territory, content: "All countries", count: all.length },
            ...territories.map((t) => ({
              href: href({ territory: t }),
              active: territory === t,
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
        <ShareZip territory={territory} label={territory ? `all ${territory} requests (.zip)` : "all requests (.zip)"} />
      </div>

      {shown.length === 0 ? (
        <p className="text-gray">No issues for this filter.</p>
      ) : (
        <DataTable minWidth={1180}>
          <thead>
            <tr>
              <th scope="col" className="w-[4%]">
                #
              </th>
              {head("song", "Song", "w-[19%]")}
              {head("country", "Country", "w-[12%]")}
              <th scope="col" className="w-[30%]">
                Problem
              </th>
              {head("streams", "Streams", "w-[9%] text-right")}
              {head("blocked", "Blocked", "w-[10%] text-right")}
              <th scope="col" className="w-[7%]">
                Status
              </th>
              <th scope="col" className="w-[9%] text-right">
                <span className="sr-only">Request</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((issue) => {
              const ref = { song_id: issue.song_id, territory: issue.territory, error_type: issue.error_type };
              const link = (
                <Link
                  href={fixHref(issue)}
                  transitionTypes={["nav-forward"]}
                  className="text-[15px] font-bold hover:underline after:absolute after:inset-0 after:content-['']"
                >
                  {issue.title}
                </Link>
              );
              const morph = !named.has(issue.song_id);
              named.add(issue.song_id);
              return (
                <tr key={`${issue.song_id}-${issue.territory}-${issue.error_type}`} className="relative hover:[&_td]:bg-step-1">
                  <td data-desktop className="num text-gray">
                    {rank.get(issue)}
                  </td>
                  <td data-primary>
                    {morph ? (
                      <ViewTransition name={`song-${issue.song_id}`} share="morph" default="none">
                        {link}
                      </ViewTransition>
                    ) : (
                      link
                    )}
                  </td>
                  <td data-label="Country" className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <Flag code={issue.territory} size="xs" decorative />
                      {TERRITORY_NAMES[issue.territory] ?? issue.territory}
                      <span className="text-gray">· {issue.society}</span>
                    </span>
                  </td>
                  <td data-full>
                    <span className="flex items-center gap-2 font-semibold text-bone" title={SEVERITY[issue.severity].label}>
                      <SeverityIcon severity={issue.severity} size={11} />
                      <span className="sr-only">{SEVERITY[issue.severity].label}: </span>
                      {ERROR_TYPES[issue.error_type]}
                    </span>
                    <span className="mt-1 block text-[13px] leading-snug text-gray">{issue.note}</span>
                  </td>
                  <td data-label="Streams" className="num text-right">
                    {issue.streams > 0 ? formatInt(issue.streams) : <span className="text-gray-dim">—</span>}
                  </td>
                  <td data-label="Blocked" className="text-right">
                    <span className="inline-flex flex-col items-end">
                      <Money value={issue.blocked_eur} className="text-[22px] leading-none" />
                      {issue.missing_share_pct < 100 && <span className="mt-1 text-xs text-gray">{formatPct(issue.missing_share_pct)} of rights</span>}
                    </span>
                  </td>
                  <td data-label="Status">
                    <RequestStatus issue={ref} />
                  </td>
                  <td className="text-right max-md:pt-3! max-md:text-left!">
                    <RequestButton issue={{ ...ref, title: issue.title, society: issue.society, blocked_eur: issue.blocked_eur }} size="sm" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      )}
      <p className="m-0 mt-6 border-t border-line pt-5 text-[13px] text-gray">
        Blocked = streams × the assumed rate per stream in that country × the share that doesn&apos;t reach the writers. Rates are
        assumptions, not paid amounts.
      </p>
    </>
  );
}
