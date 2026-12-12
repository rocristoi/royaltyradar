import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ViewTransition } from "react";

import { ChipLinks } from "@/components/controls";
import { Flag } from "@/components/flag";
import { RequestButton, RequestStatus } from "@/components/request-sheet";
import { Screen } from "@/components/screen";
import { SentCount } from "@/components/sent-count";
import { ShareZip } from "@/components/share-zip";
import { ApiDown, DataTable, Fallback, Loading, Money, PendingNotice, ScreenTitle, SeverityIcon } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { territoryName } from "@/lib/i18n";
import { formatEur, formatInt, formatPct, percent } from "@/lib/labels";
import { fixHref, issueRef } from "@/lib/links";
import type { Issue } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("issues") };
}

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
  const t = useTranslations("issues");
  return (
    <Screen>
      <div className="pt-2 md:pt-10">
        <ScreenTitle>{t("title")}</ScreenTitle>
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
  const [[list, error], [overview], t, tn, te, ts] = await Promise.all([
    attempt(api.issues()),
    attempt(api.overview()),
    getTranslations("issues"),
    getTranslations("territories"),
    getTranslations("errorTypes"),
    getTranslations("severity"),
  ]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;

  const all = list.issues;
  // Totals come from the API, where issues of one song × territory are combined: adding each issue's
  // own € would count a writer's missing share twice (a split issue and a writer issue, say).
  const naive = (issues: Issue[]) => issues.reduce((s, i) => s + i.blocked_eur, 0);
  const totalAll = overview?.total_eur ?? naive(all);
  const shown = all.filter((i) => !territory || i.territory === territory).sort(SORTS[sort].by);
  const total = territory
    ? (overview?.by_territory.find((r) => r.territory === territory)?.blocked_eur ?? (overview ? 0 : naive(shown)))
    : totalAll;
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
        {t.rich("summary", { count: shown.length, total: formatEur(total), money: (chunks) => <span className="text-money">{chunks}</span> })}
        {territory ? t("summaryIn", { country: territoryName(tn, territory), share: percent(total, totalAll) }) : ""}
        <SentCount refs={shown.map(issueRef)} />
      </p>

      <div className="mt-8 mb-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <ChipLinks
          label={t("filterLabel")}
          items={[
            { href: href({ territory: null }), active: !territory, content: t("allCountries"), count: all.length },
            ...territories.map((code) => ({
              href: href({ territory: code }),
              active: territory === code,
              content: (
                <>
                  <Flag code={code} size="xs" decorative />
                  {territoryName(tn, code)}
                </>
              ),
              count: all.filter((i) => i.territory === code).length,
            })),
          ]}
        />
        <ShareZip territory={territory} label={territory ? t("zipCountry", { country: territory }) : t("zipAll")} />
      </div>

      {shown.length === 0 ? (
        <p className="text-gray">{t("empty")}</p>
      ) : (
        <DataTable minWidth={1180}>
          <thead>
            <tr>
              <th scope="col" className="w-[4%]">
                {t("columns.rank")}
              </th>
              {head("song", t("columns.song"), "w-[19%]")}
              {head("country", t("columns.country"), "w-[12%]")}
              <th scope="col" className="w-[30%]">
                {t("columns.problem")}
              </th>
              {head("streams", t("columns.streams"), "w-[9%] text-right")}
              {head("blocked", t("columns.blocked"), "w-[10%] text-right")}
              <th scope="col" className="w-[7%]">
                {t("columns.status")}
              </th>
              <th scope="col" className="w-[9%] text-right">
                <span className="sr-only">{t("columns.request")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((issue) => {
              const ref = issueRef(issue);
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
                <tr key={issue.issue_id} className="relative hover:[&_td]:bg-step-1">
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
                  <td data-label={t("columns.country")} className="whitespace-nowrap">
                    <span className="inline-flex items-center gap-2">
                      <Flag code={issue.territory} size="xs" decorative />
                      {territoryName(tn, issue.territory)}
                      <span className="text-gray">· {issue.society}</span>
                    </span>
                  </td>
                  <td data-full>
                    <span className="flex items-center gap-2 font-semibold text-bone" title={ts(`${issue.severity}.label`)}>
                      <SeverityIcon severity={issue.severity} size={11} />
                      <span className="sr-only">{ts(`${issue.severity}.label`)}: </span>
                      {te(issue.error_type)}
                    </span>
                    <span className="mt-1 block text-[13px] leading-snug text-gray">{issue.note}</span>
                  </td>
                  <td data-label={t("columns.streams")} className="num text-right">
                    {issue.streams > 0 ? formatInt(issue.streams) : <span className="text-gray-dim">—</span>}
                  </td>
                  <td data-label={t("columns.blocked")} className="text-right">
                    <span className="inline-flex flex-col items-end">
                      <Money value={issue.blocked_eur} className="text-[22px] leading-none" />
                      {issue.missing_share_pct < 100 && <span className="mt-1 text-xs text-gray">{t("ofRights", { share: formatPct(issue.missing_share_pct) })}</span>}
                    </span>
                  </td>
                  <td data-label={t("columns.status")}>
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
      <p className="m-0 mt-6 border-t border-line pt-5 text-[13px] text-gray">{t("footnote")}</p>
    </>
  );
}
