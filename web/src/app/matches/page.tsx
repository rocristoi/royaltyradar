import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/screen";

import { ChipLinks } from "@/components/controls";
import { ApiDown, DataTable, Fallback, Loading, MethodBadge, PendingNotice, ScreenTitle } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt } from "@/lib/labels";
import type { MatchLink, MatchMethod } from "@/lib/types";

export const metadata: Metadata = { title: "AI Matches" };

const rejectedByAI = (m: MatchLink) => m.match_method === "none" && m.match_reason.startsWith("Claude");
const reason = (m: MatchLink) => m.match_reason.replace(/^Claude:\s*/, "");

const FILTERS = {
  all: { label: "All", test: () => true },
  ai: { label: "Linked by AI", test: (m: MatchLink) => m.match_method === "llm" },
  rejected: { label: "Rejected by AI", test: rejectedByAI },
  title: { label: "By title", test: (m: MatchLink) => m.match_method === "title" },
  none: { label: "Unmatched", test: (m: MatchLink) => m.match_method === "none" && !rejectedByAI(m) },
} as const;
type Filter = keyof typeof FILTERS;

/** 05 · AI Matches: how every reported line was tied to a catalog song, and why. */
export default function MatchesPage({ searchParams }: PageProps<"/matches">) {
  return (
    <Screen>
      <div className="pt-2 md:pt-10">
        <ScreenTitle>AI Matches</ScreenTitle>
        <p className="m-0 mt-6 max-w-[680px] text-[17px] leading-normal text-gray md:text-lg">
          First by code, then by title. What is still unclear, the AI decides: radio edits, remixes, titles spelled differently. Every
          decision comes with its reason, including when it refuses to link a song.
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
  const [list, error] = await attempt(api.matches());
  if (error) return <ApiDown message={error.message} />;
  if (list.pending) return <PendingNotice step={list.pending} />;

  const stats = list.stats;
  const sum = (m: MatchMethod) => (stats ? stats.usage[m] + stats.registrations[m] : 0);
  const rows = list.matches.filter(FILTERS[filter].test);
  const columns = [
    { value: sum("isrc") + sum("iswc"), label: "By code", hint: "same ISRC or ISWC" },
    { value: sum("title"), label: "By title", hint: "same title once normalised" },
    { value: sum("llm"), label: "By AI", hint: "versions, remixes, titles spelled differently" },
    {
      value: sum("none"),
      label: "No match",
      hint: `of which ${list.matches.filter(rejectedByAI).length} rejected by AI: similar, but different songs`,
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

      <section aria-label="All decisions" className="mt-16 md:mt-20">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-section m-0">All decisions</h2>
          <ChipLinks
            label="Filter by method"
            items={(Object.keys(FILTERS) as Filter[])
              .map((k) => ({
                href: k === "all" ? "/matches" : `/matches?m=${k}`,
                active: filter === k,
                content: FILTERS[k].label,
                count: list.matches.filter(FILTERS[k].test).length,
              }))
              .filter((c) => c.count > 0 || c.active)}
          />
        </div>

        {rows.length === 0 ? (
          <p className="text-gray">No rows for this filter.</p>
        ) : (
          <DataTable minWidth={1000}>
            <thead>
              <tr>
                <th scope="col" className="w-[27%]">
                  Reported title
                </th>
                <th scope="col" className="w-[22%]">
                  Catalog song
                </th>
                <th scope="col" className="w-[12%]">
                  Method
                </th>
                <th scope="col" className="w-[8%] text-right">
                  Score
                </th>
                <th scope="col" className="w-[31%]">
                  Reason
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
                        {m.territory} · {m.kind === "usage" ? `${formatInt(m.streams ?? 0)} streams` : `${m.society} registration`}
                      </span>
                    </span>
                  </td>
                  <td data-label="Catalog song">
                    {m.song_id ? (
                      <Link
                        href={`/songs/${encodeURIComponent(m.song_id)}`}
                        transitionTypes={["nav-forward"]}
                        className="text-[15px] font-bold underline decoration-gray-dim underline-offset-4 hover:decoration-bone"
                      >
                        {m.song_title}
                      </Link>
                    ) : (
                      <span className="text-sm text-gray">No match</span>
                    )}
                  </td>
                  <td data-label="Method">
                    <MethodBadge method={m.match_method} rejected={rejectedByAI(m)} />
                  </td>
                  <td data-label="Title score" className="num text-right text-gray">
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
          Matches by code (ISRC, ISWC) are counted, not listed: there is nothing to explain. The score is title similarity, 0–100.
        </p>
      </section>
    </>
  );
}
