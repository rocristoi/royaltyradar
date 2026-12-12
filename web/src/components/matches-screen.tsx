"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Globe } from "@/components/globe/Globe";
import { toast } from "@/components/toast/Toast";
import { formatInt } from "@/lib/labels";
import { NavLink, useScreenReady } from "@/lib/navigation";
import { haptic } from "@/lib/native/haptics";
import { getChecks, restoreChecks, setCheck, useChecks } from "@/lib/progress";
import { compareTitles, type TitlePart } from "@/lib/title-diff";
import type { MatchLink, MatchMethod, MatchStats } from "@/lib/types";

/** Below this score the AI is not sure, and the user has the last word (design: SURE_SCORE). */
const SURE = 95;

type Group = "code" | "title" | "ai";
const GROUP_METHODS: Record<Group, MatchMethod[]> = { code: ["isrc", "iswc"], title: ["title", "ipi"], ai: ["llm"] };

const rejectedByAI = (m: MatchLink) => m.match_method === "none" && m.match_reason.startsWith("Claude");
const byAI = (m: MatchLink) => m.match_method === "llm" || rejectedByAI(m);
const reason = (m: MatchLink) => m.match_reason.replace(/^Claude:\s*/, "");

/** Labels: messages/en.json, matches.filters.<key>. */
const FILTERS = {
  all: () => true,
  check: () => true, // "to check": rows the AI was not sure about and nobody answered yet (handled in matches())
  ai: byAI, // linked by AI, or turned down by it (the "Rejected" chip shows those alone)
  title: (m: MatchLink) => m.match_method === "title" || m.match_method === "ipi",
  rejected: rejectedByAI,
  none: (m: MatchLink) => m.match_method === "none" && !rejectedByAI(m),
} as const;
type Filter = keyof typeof FILTERS;

/** "93.5%", "3%": one decimal at most. */
const pctText = (n: number) => `${Math.round(n * 10) / 10}%`;

function Parts({ parts, extra = true }: { parts: TitlePart[]; extra?: boolean }) {
  return (
    <>
      {parts.map((p, i) =>
        p.kind === "same" ? (
          <span key={i}>{p.text}</span>
        ) : p.kind === "letter" ? (
          <mark key={i} className="df-l">
            {p.text}
          </mark>
        ) : extra ? (
          <mark key={i} className="df-x">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

export function MatchesScreen({
  matches,
  stats,
  reportedRows,
  issueCount,
  version,
}: {
  matches: MatchLink[];
  stats: MatchStats | null;
  reportedRows: number | null;
  issueCount: number;
  version: string;
}) {
  useScreenReady();
  const t = useTranslations("matches");
  const checks = useChecks();
  // The three cards: reported streaming lines by who decided them (the API counts them per tier). "By AI" is
  // every line the AI judged: the ones it linked and the close titles it turned down as a different song.
  const usage = stats?.usage;
  const aiRejected = usage ? Math.min(usage.none, matches.filter((m) => m.kind === "usage" && rejectedByAI(m)).length) : 0;
  const count = (g: Group) => (usage ? GROUP_METHODS[g].reduce((a, m) => a + usage[m], 0) + (g === "ai" ? aiRejected : 0) : 0);
  // The card picked at first: By AI, as in the design, unless the AI judged nothing (then its 0% lights no dots).
  const [hi, setHi] = useState<Group>(() => (count("ai") > 0 ? "ai" : "title"));
  const [filter, setFilter] = useState<Filter>("all");

  const totalLines = usage ? Object.values(usage).reduce((a, n) => a + n, 0) : 0;
  const share = (g: Group) => (totalLines ? (count(g) / totalLines) * 100 : 0);
  const groups: Group[] = ["code", "title", "ai"];
  let at = 0;
  const ranges = Object.fromEntries(
    groups.map((g) => {
      const from = at;
      at += totalLines ? count(g) / totalLines : 0;
      return [g, [from, at] as const];
    }),
  ) as Record<Group, readonly [number, number]>;

  const key = (m: MatchLink) => `${version}:${m.kind}:${m.item_id}`;
  const rows = matches.map((m) => {
    const unsure = byAI(m) && m.match_score < SURE;
    const said = checks[key(m)] as "yes" | "no" | undefined;
    const song = m.song_title ?? m.candidates[0]?.title ?? "";
    const linked = said ? said === "yes" : Boolean(m.song_id);
    const [rep, cat] = compareTitles(m.title, song);
    return { m, unsure, said, song, linked, rep, cat, ask: unsure && !said };
  });
  const toCheck = rows.filter((r) => r.ask).length;
  const matchesFilter = (k: Filter, r: (typeof rows)[number]) => (k === "check" ? r.ask : FILTERS[k](r.m));
  const shown = rows.filter((r) => matchesFilter(filter, r));

  const say = (m: MatchLink, title: string, what: "yes" | "no" | null) => {
    const before = { ...getChecks() };
    setCheck(key(m), what);
    if (!what) return;
    haptic("select");
    toast(t(what === "yes" ? "toastSame" : "toastNot", { title }), () => restoreChecks(before));
  };

  const pick = (g: Group) => {
    if (hi !== g) setHi(g);
  };
  const click = (g: Group) => {
    haptic("select");
    setHi(g);
    const f: Filter = g === "ai" ? "ai" : g === "title" ? "title" : "all";
    setFilter((cur) => (cur === f ? "all" : f));
    const el = document.getElementById("ai-list");
    if (f !== "all" && el && el.getBoundingClientRect().top > innerHeight * 0.6) {
      scrollBy({ top: el.getBoundingClientRect().top - innerHeight * 0.4, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };

  const chips = (Object.keys(FILTERS) as Filter[])
    .map((k) => ({ k, n: rows.filter((r) => matchesFilter(k, r)).length }))
    .filter((c) => c.k === "all" || c.n > 0 || c.k === filter);
  const aiRows = rows.filter((r) => byAI(r.m)).length;

  return (
    <>
      <div className="stage">
        <div className="hero-sky">
          <Globe mode="spin" view="matches" share={ranges[hi]} ariaLabel={t("globeLabel")} />
        </div>
        <section className="hero-copy" aria-label={t("sectionLabel")}>
          <div className="globe-spot" />
          {reportedRows !== null && (
            <div className="readout hero-readout">
              <span>{t("reportedRows")}</span>
              <b>{formatInt(reportedRows)}</b>
            </div>
          )}
          <h1 className="font-display hero-title m-0">{t.rich("title", { br: () => <br /> })}</h1>
          <div className="hero-foot">
            <p className="hero-lead">{t("lead")}</p>
          </div>
        </section>

        <div className="card-row" role="group" aria-label={t("cardsLabel")}>
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              className="glass-card ai-stat"
              aria-pressed={hi === g}
              onMouseEnter={() => pick(g)}
              onFocus={() => pick(g)}
              onClick={() => click(g)}
            >
              <span>
                <span className="font-display card-name">{t(`groups.${g}.label`)}</span>
                <span className="num card-text">{t("lines", { count: count(g) })}</span>
              </span>
              <span>
                <span className="font-display num card-amt ai-pct">{pctText(share(g))}</span>
                <span className="num card-foot block!">{t(`groups.${g}.how`)}</span>
              </span>
            </button>
          ))}
        </div>

        <section className="glass-card ai-list" id="ai-list" aria-label={t("listTitle")}>
          <div className="mb-[18px] flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display m-0 text-[48px]">{t("listTitle")}</h2>
              <p className="m-0 mt-2 text-[14px] text-gray">
                {toCheck ? t("toCheck", { count: toCheck }) : aiRows ? t("allChecked") : t("noAi")}
              </p>
            </div>
            <div role="toolbar" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
              {chips.map((c) => (
                <button
                  key={c.k}
                  type="button"
                  className="chip"
                  aria-pressed={filter === c.k}
                  onClick={() => {
                    haptic("select");
                    setFilter(c.k);
                    if (c.k === "ai" || c.k === "title") setHi(c.k);
                  }}
                >
                  {t(`filters.${c.k}`)}
                  <span className="num opacity-60">{c.n}</span>
                </button>
              ))}
            </div>
          </div>

          {shown.length === 0 ? (
            <p className="m-0 border-t border-line-strong py-10 text-[15px] text-gray">{t("empty")}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="t ai-table rr-stack" style={{ minWidth: 1080 }}>
                <thead>
                  <tr>
                    <th scope="col" style={{ width: "22%" }}>
                      {t("table.reported")}
                    </th>
                    <th scope="col" style={{ width: "18%" }}>
                      {t("table.catalogSong")}
                    </th>
                    <th scope="col" style={{ width: "8%" }}>
                      {t("table.method")}
                    </th>
                    <th scope="col" style={{ width: "10%" }}>
                      {t("table.score")}
                    </th>
                    <th scope="col" style={{ width: "24%" }}>
                      {t("table.reason")}
                    </th>
                    <th scope="col" style={{ width: "18%" }}>
                      {t("table.check")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ m, song, linked, rep, cat, said, unsure, ask }) => {
                    const rejected = rejectedByAI(m);
                    const ai = byAI(m);
                    const exact = !ai && (m.match_method !== "title" || m.match_score >= 100);
                    return (
                      <tr key={`${m.kind}-${m.item_id}`}>
                        <td>
                          <div className="flex flex-col gap-1">
                            <span className="text-[14px] leading-[1.7]">
                              <Parts parts={rep} />
                            </span>
                            <span className="num text-[12px] text-gray">
                              {m.territory} · {m.kind === "usage" ? t("streams", { count: formatInt(m.streams ?? 0) }) : t("registration", { society: m.society ?? "" })}
                            </span>
                          </div>
                        </td>
                        <td>
                          {linked && song ? (
                            m.song_id ? (
                              <NavLink href={`/songs/${encodeURIComponent(m.song_id)}`} className="text-[15px] leading-normal font-bold hover:underline">
                                <Parts parts={cat} extra={false} />
                              </NavLink>
                            ) : (
                              <span className="text-[15px] leading-normal font-bold">
                                <Parts parts={cat} extra={false} />
                              </span>
                            )
                          ) : rejected || said === "no" ? (
                            <>
                              <span className="method method-rejected">
                                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                                  <path d="M2 2l6 6M8 2l-6 6" />
                                </svg>
                                {t("rejected")}
                              </span>
                              {song && <span className="mt-1.5 block text-[12px] text-gray">{t("closest", { song })}</span>}
                            </>
                          ) : (
                            <span className="text-sm text-gray">{t("noMatch")}</span>
                          )}
                        </td>
                        <td>
                          {ai ? (
                            <span className="method method-ai">{t("methods.ai")}</span>
                          ) : m.match_method === "none" ? (
                            <span className="method method-none">{t("methods.none")}</span>
                          ) : (
                            <span className="method method-code">{t(m.match_method === "title" || m.match_method === "ipi" ? "methods.title" : "methods.code")}</span>
                          )}
                        </td>
                        <td>
                          {exact ? (
                            <span className="text-[14px] text-gray">{t("exact")}</span>
                          ) : (
                            <div className="flex w-[76px] flex-col gap-[7px]">
                              <span className="font-display num text-[26px] leading-none" style={{ color: linked ? "#111110" : "#66645E" }}>
                                {Math.round(m.match_score)}%
                              </span>
                              <span aria-hidden="true" className="block h-[3px] bg-ink/12">
                                <span className="block h-[3px]" style={{ width: `${Math.round(m.match_score)}%`, background: linked ? "#111110" : "#66645E" }} />
                              </span>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className="text-[14px] leading-normal">{reason(m)}</span>
                        </td>
                        <td>
                          {ask ? (
                            <div className="you" role="group" aria-label={t("askLabel", { title: m.title, song })}>
                              <button type="button" onClick={() => say(m, m.title, "yes")}>
                                {t("same")}
                              </button>
                              <button type="button" onClick={() => say(m, m.title, "no")}>
                                {t("notSame")}
                              </button>
                            </div>
                          ) : said ? (
                            <span className="inline-flex items-center gap-2.5 text-[14px]">
                              <span>{said === "yes" ? t("same") : t("notSame")}</span>
                              <button type="button" className="btn-text text-[13px]!" onClick={() => say(m, m.title, null)}>
                                {t("change")}
                              </button>
                            </span>
                          ) : (
                            <span className="you-no text-[14px] text-gray">{unsure ? "" : t("noNeed")}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <div className="page-foot">
        <p>{t("footnote")}</p>
        <NavLink href="/issues" className="btn-main btn-lg">
          {t("seeIssues", { count: issueCount })}
        </NavLink>
      </div>
    </>
  );
}
