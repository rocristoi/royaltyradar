import type { Metadata } from "next";
import Link from "next/link";
import { Screen } from "@/components/screen";
import { Suspense } from "react";

import { ChipLinks } from "@/components/controls";
import { ApiDown, DataTable, Fallback, MethodBadge, PendingNotice, ScreenTitle } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt, TERRITORY_NAMES } from "@/lib/labels";
import type { MatchLink, MatchMethod } from "@/lib/types";

export const metadata: Metadata = { title: "Potriviri AI" };

const rejectedByAI = (m: MatchLink) => m.match_method === "none" && m.match_reason.startsWith("Claude");
const reason = (m: MatchLink) => m.match_reason.replace(/^Claude:\s*/, "");
/** Quote the AI's reason, unless it already opens with a quotation mark. */
const quoted = (s: string) => (/^[„"“«]/.test(s) ? s : `„${s}”`);

const FILTERS = {
  all: { label: "Toate", test: () => true },
  ai: { label: "Legate de AI", test: (m: MatchLink) => m.match_method === "llm" },
  rejected: { label: "Respinse de AI", test: rejectedByAI },
  title: { label: "Prin titlu", test: (m: MatchLink) => m.match_method === "title" },
  none: { label: "Nepotrivite", test: (m: MatchLink) => m.match_method === "none" && !rejectedByAI(m) },
} as const;
type Filter = keyof typeof FILTERS;

/** 05 · Potriviri AI: how every reported line was tied to a catalog song, and why. */
export default function MatchesPage({ searchParams }: PageProps<"/matches">) {
  return (
    <Screen>
      <div className="pt-2 md:pt-10">
        <ScreenTitle>Potriviri AI</ScreenTitle>
        <p className="m-0 mt-6 max-w-[680px] text-[17px] leading-normal text-gray md:text-lg">
          Întâi după cod, apoi după titlu. Ce rămâne neclar decide AI-ul: versiuni radio, remixuri, titluri scrise altfel. Fiecare decizie
          vine cu motivul ei, inclusiv când refuză să lege o piesă.
        </p>
        <Suspense fallback={<Fallback className="min-h-[40vh]" />}>
          <Matches searchParams={searchParams} />
        </Suspense>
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
  const featured = list.matches.find(rejectedByAI) ?? list.matches.find((m) => m.match_method === "llm");
  const rows = list.matches.filter(FILTERS[filter].test);
  const columns = [
    { value: sum("isrc") + sum("iswc"), label: "Prin cod", hint: "ISRC sau ISWC identic" },
    { value: sum("title"), label: "Prin titlu", hint: "același titlu după normalizare" },
    { value: sum("llm"), label: "Prin AI", hint: "versiuni, remixuri, titluri scrise altfel" },
    {
      value: sum("none"),
      label: "Fără potrivire",
      hint: `din care ${list.matches.filter(rejectedByAI).length} respinse de AI: seamănă, dar sunt alte piese`,
    },
  ];

  return (
    <>
      {featured && (
        <section aria-label="O decizie a AI-ului" className="mt-12 border-t border-line pt-8 md:mt-14">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5 text-[17px] md:text-lg">
            <span>„{featured.title}”</span>
            <svg
              width="16"
              height="16"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden
              className="text-gray"
            >
              <path d="M3 8h10M9 4l4 4-4 4" />
            </svg>
            {featured.song_id ? (
              <Link
                href={`/songs/${encodeURIComponent(featured.song_id)}`}
                transitionTypes={["nav-forward"]}
                className="underline decoration-gray-dim underline-offset-4"
              >
                {featured.song_title}
              </Link>
            ) : (
              <span className="text-gray">
                {featured.candidates[0] ? `nu „${featured.candidates[0].title}”` : "nicio piesă din catalog"}
              </span>
            )}
            <MethodBadge method={featured.match_method} rejected={rejectedByAI(featured)} />
          </div>
          <blockquote className="m-0 mt-8 max-w-[1100px] text-[clamp(34px,5.4vw,76px)] leading-[1.02] font-extrabold tracking-[-0.03em] text-balance md:mt-10">
            {quoted(reason(featured))}
          </blockquote>
          <p className="m-0 mt-7 max-w-[620px] text-[15px] leading-normal text-gray">
            {featured.kind === "usage"
              ? `${formatInt(featured.streams ?? 0)} ascultări raportate în ${TERRITORY_NAMES[featured.territory] ?? featured.territory}.`
              : `Înregistrare la ${featured.society}.`}{" "}
            {rejectedByAI(featured) ? "Respinsele nu intră în calculul sumelor blocate." : "Legate de AI, intră în calculul sumelor."}
          </p>
        </section>
      )}

      <dl className="m-0 mt-14 grid grid-cols-2 gap-y-8 border-t border-line pt-6 md:mt-16 md:grid-cols-4">
        {columns.map((c, i) => (
          <div
            key={c.label}
            className={`flex min-w-0 flex-col gap-2 pr-6 md:px-7 md:first:pl-0 ${i > 0 ? "md:border-l md:border-line" : ""}`}
          >
            <dd className="font-display num m-0 text-[clamp(56px,6vw,88px)]">{formatInt(c.value)}</dd>
            <dt className="text-[15px] font-bold">{c.label}</dt>
            <span className="text-[13px] leading-normal text-gray">{c.hint}</span>
          </div>
        ))}
      </dl>

      <section aria-label="Toate deciziile" className="mt-16 md:mt-20">
        <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="font-display text-section m-0">Toate deciziile</h2>
          <ChipLinks
            label="Filtru metodă"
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
          <p className="text-gray">Niciun rând pentru filtrul ales.</p>
        ) : (
          <DataTable minWidth={1000}>
            <thead>
              <tr>
                <th scope="col" className="w-[27%]">
                  Titlu raportat
                </th>
                <th scope="col" className="w-[22%]">
                  Piesa din catalog
                </th>
                <th scope="col" className="w-[12%]">
                  Metodă
                </th>
                <th scope="col" className="w-[8%] text-right">
                  Scor
                </th>
                <th scope="col" className="w-[31%]">
                  Motiv
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((m) => (
                <tr key={`${m.kind}-${m.item_id}`}>
                  <td data-primary>
                    <span className="flex flex-col gap-1">
                      <span className="text-[15px]">„{m.title}”</span>
                      <span className="num text-xs text-gray">
                        {m.territory} · {m.kind === "usage" ? `${formatInt(m.streams ?? 0)} ascultări` : `înregistrare ${m.society}`}
                      </span>
                    </span>
                  </td>
                  <td data-label="Din catalog">
                    {m.song_id ? (
                      <Link
                        href={`/songs/${encodeURIComponent(m.song_id)}`}
                        transitionTypes={["nav-forward"]}
                        className="text-[15px] font-bold underline decoration-gray-dim underline-offset-4 hover:decoration-bone"
                      >
                        {m.song_title}
                      </Link>
                    ) : (
                      <span className="text-sm text-gray">Nicio potrivire</span>
                    )}
                  </td>
                  <td data-label="Metodă">
                    <MethodBadge method={m.match_method} rejected={rejectedByAI(m)} />
                  </td>
                  <td data-label="Scor titlu" className="num text-right text-gray">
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
          Potrivirile după cod (ISRC, ISWC) sunt numărate, nu listate: acolo nu e nimic de explicat. Scorul e asemănarea titlurilor, 0–100.
        </p>
      </section>
    </>
  );
}
