import type { Metadata } from "next";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";


import { ChipLinks } from "@/components/controls";
import { Screen } from "@/components/screen";
import { ApiDown, DataTable, Fallback, Loading, MethodBadge, PendingNotice, ScreenTitle } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt } from "@/lib/labels";
import type { MatchLink, MatchMethod } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("matches") };
}

const rejectedByAI = (m: MatchLink) => m.match_method === "none" && m.match_reason.startsWith("Claude");
const reason = (m: MatchLink) => m.match_reason.replace(/^Claude:\s*/, "");

/** Labels in messages/en.json: matches.filters.<key>. */
const FILTERS = {
  all: { test: () => true },
  ai: { test: (m: MatchLink) => m.match_method === "llm" },
  rejected: { test: rejectedByAI },
  title: { test: (m: MatchLink) => m.match_method === "title" },
  none: { test: (m: MatchLink) => m.match_method === "none" && !rejectedByAI(m) },
} as const;
type Filter = keyof typeof FILTERS;

/** 05 · AI Matches: how every reported line was tied to a catalog song, and why. */
export default function MatchesPage({ searchParams }: PageProps<"/matches">) {
  const t = useTranslations("matches");
  return (
    <Screen>
      <div className="pt-2 md:pt-10">
        <ScreenTitle>{t("title")}</ScreenTitle>
        <p className="m-0 mt-6 max-w-[680px] text-[17px] leading-normal text-gray md:text-lg">
          {t("lead")}
        </p>
        <Loading fallback={<Fallback className="min-h-[40vh]" />}>
          <Matches searchParams={searchParams} />
        </Loading>
      </div>
    </Screen>
  );
}

async function Matches({ searchParams }: { searchParams: PageProps<"/matches">["searchParams"] }) {
  const raw = (await searchParams).m;
  const filter: Filter = typeof raw === "string" && raw in FILTERS ? (raw as Filter) : "all";
  const [[list, error], t] = await Promise.all([attempt(api.matches()), getTranslations("matches")]);
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;

  const stats = list.stats;
  const sum = (m: MatchMethod) => (stats ? stats.usage[m] + stats.registrations[m] : 0);
  const rows = list.matches.filter(FILTERS[filter].test);
  const columns = [
    { value: sum("isrc") + sum("iswc"), label: t("columns.byCode.label"), hint: t("columns.byCode.hint") },
    { value: sum("title") + sum("ipi"), label: t("columns.byTitle.label"), hint: t("columns.byTitle.hint") },
    { value: sum("llm"), label: t("columns.byAi.label"), hint: t("columns.byAi.hint") },
    {
      value: sum("none"),
      label: t("columns.noMatch.label"),
      hint: t("columns.noMatch.hint", { rejected: list.matches.filter(rejectedByAI).length }),
    },
  ];

  return (
    <>
      <dl className="m-0 mt-10 grid grid-cols-2 gap-y-8 border-t border-line pt-6 md:mt-12 md:grid-cols-4">
        {columns.map((c, i) => (
          <div
            key={c.label}
            className={`flex min-w-0 flex-col gap-2 pr-6 md:px-7 md:first:pl-0 ${i > 0 ? "md:border-l md:border-line" : ""}`}
          >
            <dd className="font-display num m-0 text-[40px] md:text-[48px]">{formatInt(c.value)}</dd>
            <dt className="text-[15px] font-bold">{c.label}</dt>
            <span className="text-[13px] leading-normal text-gray">{c.hint}</span>
          </div>
        ))}
      </dl>

      <section aria-label={t("allDecisions")} className="mt-16 md:mt-20">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-section m-0">{t("allDecisions")}</h2>
          <ChipLinks
            label={t("filterLabel")}
            items={(Object.keys(FILTERS) as Filter[])
              .map((k) => ({
                href: k === "all" ? "/matches" : `/matches?m=${k}`,
                active: filter === k,
                content: t(`filters.${k}`),
                count: list.matches.filter(FILTERS[k].test).length,
              }))
              .filter((c) => c.count > 0 || c.active)}
          />
        </div>

        {rows.length === 0 ? (
          <p className="text-gray">{t("empty")}</p>
        ) : (
          <DataTable minWidth={1000}>
            <thead>
              <tr>
                <th scope="col" className="w-[27%]">
                  {t("table.reported")}
                </th>
                <th scope="col" className="w-[22%]">
                  {t("table.catalogSong")}
                </th>
                <th scope="col" className="w-[12%]">
                  {t("table.method")}
                </th>
                <th scope="col" className="w-[8%] text-right">
                  {t("table.score")}
                </th>
                <th scope="col" className="w-[31%]">
                  {t("table.reason")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={`${m.kind}-${m.item_id}`}>
                  <td data-primary>
                    <span className="flex flex-col gap-1">
                      <span className="text-[15px]">&ldquo;{m.title}&rdquo;</span>
                      <span className="num text-xs text-gray">
                        {m.territory} · {m.kind === "usage" ? t("streams", { count: formatInt(m.streams ?? 0) }) : t("registration", { society: m.society ?? "" })}
                      </span>
                    </span>
                  </td>
                  <td data-label={t("table.catalogSong")}>
                    {m.song_id ? (
                      <Link
                        href={`/songs/${encodeURIComponent(m.song_id)}`}
                        transitionTypes={["nav-forward"]}
                        className="text-[15px] font-bold underline decoration-gray-dim underline-offset-4 hover:decoration-bone"
                      >
                        {m.song_title}
                      </Link>
                    ) : (
                      <span className="text-sm text-gray">{t("noMatch")}</span>
                    )}
                  </td>
                  <td data-label={t("table.method")}>
                    <MethodBadge method={m.match_method} rejected={rejectedByAI(m)} />
                  </td>
                  <td data-label={t("table.titleScore")} className="num text-right text-gray">
                    {Math.round(m.match_score)}
                  </td>
                  <td data-full className="leading-normal">
                    {reason(m)}
                  </td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
        <p className="m-0 mt-6 border-t border-line pt-5 text-[13px] text-gray">
          {t("footnote")}
        </p>
      </section>
    </>
  );
}
