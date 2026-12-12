"use client";

import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { Globe } from "@/components/globe/Globe";
import { ShareZip } from "@/components/share-zip";
import { toast } from "@/components/toast/Toast";
import { SeverityIcon } from "@/components/ui";
import { territoryName } from "@/lib/i18n";
import { blocked, claimable, doneShare, isGlobeCountry, plain, SEVERITY_ORDER, sum, type GlobeCountry, type IssueRow } from "@/lib/issues";
import { formatEur, formatInt, formatPct, percent } from "@/lib/labels";
import { fixHref } from "@/lib/links";
import { NavLink, useGo, useScreenReady } from "@/lib/navigation";
import { haptic } from "@/lib/native/haptics";
import { flagNew, getReady, loadList, loadSeen, restoreReady, saveList, saveSeen, setReady, takeBack, useReady } from "@/lib/progress";

/** Labels: messages/en.json, issues.sorts.<key>. */
const SORTS = {
  amount: (a: IssueRow, b: IssueRow) => a.rank - b.rank,
  severity: (a: IssueRow, b: IssueRow) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || a.rank - b.rank,
  country: (a: IssueRow, b: IssueRow) => a.territory.localeCompare(b.territory) || a.rank - b.rank,
  song: (a: IssueRow, b: IssueRow) => a.title.localeCompare(b.title, "ro") || a.rank - b.rank,
} as const;
type Sort = keyof typeof SORTS;
const SHORT = 10;

export function IssuesScreen({
  rows,
  territories,
  societies,
  initialCountry,
}: {
  rows: IssueRow[];
  territories: string[];
  societies: Record<string, string>;
  initialCountry: string | null;
}) {
  useScreenReady();
  const t = useTranslations("issues");
  const tn = useTranslations("territories");
  const te = useTranslations("errorTypes");
  const ts = useTranslations("severity");
  const go = useGo();
  const ready = useReady();

  const [cc, setCc] = useState<string | null>(initialCountry);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("amount");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [more, setMore] = useState(false);
  const [hint, setHint] = useState<GlobeCountry | null>(null);
  const search = useRef<HTMLInputElement>(null);

  // Coming back from a document: the list is where it was (filter, search, sort, selection, scroll).
  useEffect(() => {
    if (!takeBack()) return;
    const l = loadList();
    if (!l) return;
    /* eslint-disable react-hooks/set-state-in-effect -- restored once, from sessionStorage */
    setCc(l.cc || null);
    setQ(l.q);
    setSort(l.sort in SORTS ? (l.sort as Sort) : "amount");
    setMore(l.more);
    setSel(new Set(l.sel));
    /* eslint-enable react-hooks/set-state-in-effect */
    requestAnimationFrame(() => window.scrollTo(0, l.y));
  }, []);

  // The country filter lives in the URL too, so a reload or a shared link keeps it.
  useEffect(() => {
    const url = new URL(location.href);
    if (cc) url.searchParams.set("territory", cc);
    else url.searchParams.delete("territory");
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }, [cc]);

  const countries = territories.filter((c) => rows.some((r) => r.territory === c));
  const here = rows.filter((r) => !cc || r.territory === cc);
  const need = plain(q.trim());
  const found = useMemo(
    () =>
      here
        .filter((r) => !need || plain([r.title, territoryName(tn, r.territory), r.society, r.note, te(r.error_type)].join(" ")).includes(need))
        .sort(SORTS[sort]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rows, cc, need, sort],
  );
  // The short list: the largest amounts. Searching shows every match.
  const short = need ? found : found.slice(0, SHORT);
  const list = more ? found : short;
  const rest = found.length - short.length;
  const tail = sum(found) - sum(short);

  const left = sum(blocked(rows, ready, cc));
  const done = claimable(rows, ready, cc);
  const doneAll = claimable(rows, ready);
  const all = rows.length > 0 && doneAll.length === rows.length;
  const open = list.filter((r) => !ready[r.issue_id]);
  const picked = rows.filter((r) => sel.has(r.issue_id) && !ready[r.issue_id]);
  const openPicked = open.filter((r) => sel.has(r.issue_id)).length;

  // The big total runs down to its new value after a fix, an undo or a change of country.
  const [shown, setShown] = useState(() => left);
  const shownRef = useRef(shown);
  useEffect(() => {
    shownRef.current = shown;
  });
  useEffect(() => {
    const seen = loadSeen();
    const from = seen && seen.cc === (cc ?? "") ? seen.left : shownRef.current;
    saveSeen(cc ?? "", left);
    if (Math.round(from) === Math.round(left) || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(left);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.max(0, Math.min(1, (now - t0) / 900));
      setShown(p === 1 ? left : left + (from - left) * Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [left, cc]);

  const leave = (r: IssueRow, fix: boolean) => {
    saveList({ cc: cc ?? "", q, sort, more, sel: [...sel].filter((id) => id !== r.issue_id), y: window.scrollY });
    if (fix && !ready[r.issue_id]) {
      setReady([r.issue_id], true);
      flagNew(r.issue_id);
    }
    go(fixHref(r));
  };

  const fixSelected = () => {
    if (!picked.length) return;
    const before = { ...getReady() };
    const prevSel = new Set(sel);
    setReady(
      picked.map((r) => r.issue_id),
      true,
    );
    setSel(new Set());
    haptic("success");
    toast(
      picked.length === 1
        ? t("toastOne", { song: picked[0].title, amount: formatEur(sum(picked)) })
        : t("toastMany", { count: picked.length, amount: formatEur(sum(picked)) }),
      () => {
        restoreReady(before);
        setSel(prevSel);
      },
    );
  };

  const toggleAll = () => {
    const next = new Set(sel);
    const every = open.length > 0 && openPicked === open.length;
    open.forEach((r) => (every ? next.delete(r.issue_id) : next.add(r.issue_id)));
    setSel(next);
  };

  const countryName = cc ? territoryName(tn, cc) : null;
  const foreign = countries.map((c) => territoryName(tn, c));
  const orList = foreign.length > 1 ? `${foreign.slice(0, -1).join(", ")} ${t("or")} ${foreign.at(-1)}` : (foreign[0] ?? "");
  const top = rows.slice(0, SHORT);
  const allCk = open.length && openPicked === open.length ? "true" : openPicked ? "mixed" : "false";

  return (
    <>
      <div className="stage">
        <div className="hero-sky">
          <div className="globe-spot" />
          <Globe
            mode="spin"
            view="issues"
            country={isGlobeCountry(cc) ? cc : null}
            hint={hint}
            done={rows.length ? doneShare(rows, ready) : [1, 1, 1]}
            ariaLabel={t("globeLabel")}
          />
        </div>
        <section className="hero-copy" aria-label={t("sectionLabel")}>
          <div className="readout hero-readout rr-clear">
            <span>{t("societiesChecked")}</span>
            <b>{countries.map((c) => societies[c] ?? c).join(" ")}</b>
          </div>
          <div className="hero-line">
            <h1 className="font-display hero-title m-0">
              {t.rich("title", { count: here.length, br: () => <br /> })}
            </h1>
            <span className="font-display num iss-total">{formatEur(shown)}</span>
          </div>
          <div className="hero-foot">
            <p className="rr-clear" style={{ maxWidth: "min(450px, max(33vw, 300px))" }}>
              {rows.length ? t("intro", { countries: countryName ?? orList }) : t("introClean")}
            </p>
            <div className="rr-clear">
              <p className="iss-unit text-right">{rows.length === 0 ? t("unitBlocked") : done.length ? t("unitStill") : t("unitTotal")}</p>
              {done.length > 0 && (
                <p className="iss-claim num">
                  <b>{formatEur(sum(done))}</b>
                  <span>{t("readyToClaim")}</span>
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="glass-card iss-list" aria-label={t("listLabel")}>
          {rows.length === 0 ? (
            <div className="flex flex-col items-start gap-3 pt-[18px] pb-[34px]">
              <h2 className="font-display m-0 text-[48px]">{t("cleanTitle")}</h2>
              <p className="m-0 max-w-[560px] text-[15px] leading-normal text-gray">{t("cleanBody")}</p>
            </div>
          ) : (
            <>
              <div className="iss-head">
                <div>
                  <h2 className="font-display m-0 text-[48px]">{countryName ? t("listTitleIn", { country: countryName }) : t("listTitle")}</h2>
                  <p className="m-0 mt-2 text-[14px] text-gray">{t("listLead")}</p>
                </div>
                <div className="iss-find">
                  <input
                    ref={search}
                    type="search"
                    className="field"
                    placeholder={t("searchPlaceholder")}
                    aria-label={t("searchLabel")}
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    autoComplete="off"
                  />
                  <select className="field" aria-label={t("sortLabel")} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                    {(Object.keys(SORTS) as Sort[]).map((k) => (
                      <option key={k} value={k}>
                        {t(`sorts.${k}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="iss-bar" role="toolbar" aria-label={t("filterLabel")}>
                {[null, ...countries].map((c) => (
                  <button
                    key={c ?? "all"}
                    type="button"
                    className="chip"
                    aria-pressed={cc === c}
                    onClick={() => {
                      haptic("select");
                      setCc(c);
                      setHint(null);
                    }}
                    onMouseEnter={() => setHint(c && c !== cc && isGlobeCountry(c) ? c : null)}
                    onMouseLeave={() => setHint(null)}
                  >
                    {c ? territoryName(tn, c) : t("allCountries")}
                    <span className="num opacity-60">{rows.filter((r) => !c || r.territory === c).length}</span>
                  </button>
                ))}
              </div>

              <div className="iss-tools">
                <button type="button" className="rr-check" role="checkbox" aria-checked={allCk} aria-label={t("selectAllLabel")} onClick={toggleAll}>
                  <span className="rr-box" />
                </button>
                <span className="text-[14px] font-bold text-ink">{picked.length ? t("selected", { count: picked.length }) : t("selectAll")}</span>
                <span className="num text-[14px] text-gray">
                  {picked.length
                    ? t("selectedBlocked", { amount: formatEur(sum(picked)) })
                    : doneAll.length
                      ? t("readyCount", { ready: doneAll.length, count: rows.length })
                      : ""}
                </span>
                <ShareZip territory={cc ?? undefined} label={cc ? t("zipCountry", { country: countryName ?? cc }) : t("zipAll", { count: rows.length })} />
                <span className="flex-1" />
                <button type="button" className="btn-ghost" onClick={fixSelected} disabled={picked.length === 0}>
                  {picked.length ? t("fixSelectedN", { count: picked.length }) : t("fixSelected")}
                </button>
              </div>

              {list.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="t iss-table rr-stack" style={{ minWidth: 1060 }}>
                    <thead>
                      <tr>
                        <th scope="col">
                          <span className="sr">{t("columns.select")}</span>
                        </th>
                        <th scope="col" style={{ width: "4%" }}>
                          {t("columns.rank")}
                        </th>
                        <th scope="col" style={{ width: "22%" }}>
                          {t("columns.song")}
                        </th>
                        <th scope="col" style={{ width: "13%" }}>
                          {t("columns.country")}
                        </th>
                        <th scope="col" style={{ width: "31%" }}>
                          {t("columns.cause")}
                        </th>
                        <th scope="col" style={{ width: "10%", textAlign: "right" }}>
                          {t("columns.streams")}
                        </th>
                        <th scope="col" style={{ width: "10%", textAlign: "right" }}>
                          {t("columns.blocked")}
                        </th>
                        <th scope="col" style={{ width: "8%" }}>
                          <span className="sr">{t("columns.action")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((r) => {
                        const isReady = Boolean(ready[r.issue_id]);
                        const isSel = sel.has(r.issue_id) && !isReady;
                        const country = territoryName(tn, r.territory);
                        const point = () => setHint(isGlobeCountry(r.territory) ? r.territory : null);
                        return (
                          <tr key={r.issue_id} className="iss-row" data-sel={isSel} data-ready={isReady} onMouseEnter={point} onMouseLeave={() => setHint(null)}>
                            <td>
                              <button
                                type="button"
                                className="rr-check"
                                role="checkbox"
                                aria-checked={isSel}
                                aria-label={t("selectRow", { song: r.title, country })}
                                disabled={isReady}
                                onClick={() => {
                                  const next = new Set(sel);
                                  if (next.has(r.issue_id)) next.delete(r.issue_id);
                                  else next.add(r.issue_id);
                                  setSel(next);
                                }}
                              >
                                <span className="rr-box" />
                              </button>
                            </td>
                            <td>
                              <span className="num text-gray">{r.rank}</span>
                            </td>
                            <td>
                              <div className="flex items-center gap-2.5">
                                <span title={ts(`${r.severity}.label`)} className="inline-flex">
                                  <SeverityIcon severity={r.severity} />
                                  <span className="sr">{ts(`${r.severity}.label`)}</span>
                                </span>
                                <NavLink
                                  href={fixHref(r)}
                                  onClick={() => saveList({ cc: cc ?? "", q, sort, more, sel: [...sel], y: window.scrollY })}
                                  onFocus={point}
                                  onBlur={() => setHint(null)}
                                  className="dlink text-[15px] font-bold"
                                >
                                  {r.title}
                                </NavLink>
                              </div>
                            </td>
                            <td>
                              <span>{country}</span>
                              <span className="text-gray">, {r.society}</span>
                            </td>
                            <td>
                              <span className="leading-normal">{r.note || te(r.error_type)}</span>
                              {r.missing_share_pct < 100 && (
                                <span className="mt-0.5 block text-[12px] text-gray">{t("ofRights", { share: formatPct(r.missing_share_pct) })}</span>
                              )}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {r.streams > 0 ? <span className="num">{formatInt(r.streams)}</span> : <span className="text-gray-dim">—</span>}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <span className="font-display num iss-amt">{formatEur(r.amount)}</span>
                            </td>
                            <td>
                              {isReady ? (
                                <a
                                  href={fixHref(r)}
                                  onClick={(e) => {
                                    e.preventDefault();
                                    leave(r, false);
                                  }}
                                  className="iss-ready"
                                  aria-label={t("readyLabel", { song: r.title, country })}
                                >
                                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                    <path d="M2.5 7.5l3 3 6-7" />
                                  </svg>
                                  {t("ready")}
                                </a>
                              ) : (
                                <a
                                  href={fixHref(r)}
                                  className="btn-ghost"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    haptic("tap");
                                    leave(r, true);
                                  }}
                                  aria-label={t("fixLabel", { song: r.title, country })}
                                >
                                  {t("fix")}
                                </a>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {rest > 0 && (
                        <tr className="iss-more">
                          <td colSpan={8}>
                            <button type="button" className="btn-text" onClick={() => setMore(!more)} aria-expanded={more}>
                              {more ? t("showFewer") : sort === "amount" ? t("seeSmaller", { count: rest, amount: formatEur(tail) }) : t("seeMore", { count: rest, amount: formatEur(tail) })}
                              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ transform: more ? "rotate(180deg)" : "none" }}>
                                <path d="M2.5 4.5 6 8l3.5-3.5" />
                              </svg>
                            </button>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="iss-none">
                  <h3 className="font-display m-0 text-[32px]">{t("noMatch")}</h3>
                  <p>{countryName ? t("noMatchBodyIn", { q, country: countryName }) : t("noMatchBody", { q })}</p>
                  <button
                    type="button"
                    className="btn-text"
                    onClick={() => {
                      setQ("");
                      search.current?.focus();
                    }}
                  >
                    {t("clearSearch")}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <div className="page-foot">
        <p className="num">
          {rows.length === 0
            ? ""
            : all
              ? t("footAll", { count: rows.length })
              : t("footTop", { share: percent(sum(top), sum(rows)), count: Math.min(SHORT, rows.length) }) + " " + t("footnote")}
        </p>
        <NavLink href={rows.length === 0 ? "/" : all ? "/finish" : "/matches"} className="btn-main btn-lg">
          {rows.length === 0 ? t("uploadNew") : all ? t("finish") : t("seeMatches")}
        </NavLink>
      </div>
    </>
  );
}
