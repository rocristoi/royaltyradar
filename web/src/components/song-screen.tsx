"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { Globe } from "@/components/globe/Globe";
import { RequestDoc } from "@/components/request-doc";
import { toast } from "@/components/toast/Toast";
import { SeverityBadge, SeverityIcon } from "@/components/ui";
import { territoryName } from "@/lib/i18n";
import { blocked, doneShare, isGlobeCountry, nextIssue, sum, type IssueRow } from "@/lib/issues";
import { formatEur, formatInt, formatPct, formatRate, SEVERITY_COLOR } from "@/lib/labels";
import { fixHref, issueRef } from "@/lib/links";
import { NavLink, songSide, useGo, useScreenReady } from "@/lib/navigation";
import { haptic } from "@/lib/native/haptics";
import { flagNew, loadList, markBack, setReady, takeNew, useReady } from "@/lib/progress";
import type { Registration, SongDetail, Writer } from "@/lib/types";

/** Same rule as the engine: case and diacritics do not make a different person. */
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").trim().toLocaleLowerCase();
const pct = (n: number | null | undefined) => (n === null || n === undefined ? "" : formatPct(n));

export function SongScreen({ detail, issue, rows, rate }: { detail: SongDetail; issue: IssueRow | null; rows: IssueRow[]; rate: number | null }) {
  useScreenReady();
  const t = useTranslations("song");
  const tn = useTranslations("territories");
  const te = useTranslations("errorTypes");
  const go = useGo();
  const ready = useReady();
  const [side] = useState(songSide);
  const [asked, setAsked] = useState(false);
  const { song } = detail;

  const isReady = issue ? Boolean(ready[issue.issue_id]) : false;
  const place = issue ? detail.territories.find((p) => p.territory === issue.territory) : undefined;
  const country = issue ? territoryName(tn, issue.territory) : "";
  // Nothing on file at the society: no diff, the document is the registration (Inregistrare.dc.html).
  const register = !issue || issue.error_type === "unregistered" || !place || place.registrations.length === 0;
  const showDoc = Boolean(issue) && (register || isReady || asked);

  const mark = (on: boolean) => {
    if (!issue) return;
    setReady([issue.issue_id], on);
    if (on) {
      haptic("success");
      toast(t("toastReady", { song: song.title, amount: formatEur(issue.amount) }), () => setReady([issue.issue_id], false));
    }
  };

  // Opened from "Fix" on Issues: say once that it is ready, with Undo. Leaving: Issues puts its list back.
  useEffect(() => {
    if (issue && takeNew(issue.issue_id)) toast(t("toastReady", { song: song.title, amount: formatEur(issue.amount) }), () => setReady([issue.issue_id], false));
    return () => markBack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = blocked(rows, ready);
  const next = issue ? nextIssue(rows, ready, issue) : undefined; // the label; the click picks within the list's country
  const others = issue ? rows.filter((r) => r.song_id === song.song_id) : [];
  const words = song.title.split(" ");
  const fit = song.title.length > 30 ? 0.62 : song.title.length > 20 ? 0.8 : 1;
  const work = [song.iswc ? `ISWC ${song.iswc}` : t("noIswc"), song.isrc ? `ISRC ${song.isrc}` : null, song.artists].filter(Boolean).join(" / ");
  const vt = (name: string) => ({ viewTransitionName: `rr-song-${name}-${side}`, viewTransitionClass: `rr-up rr-p-song rr-side-${side}` }) as React.CSSProperties;

  return (
    <>
      <div className="hero-sky" aria-hidden="true" style={{ top: -180, left: 0, right: 0 }}>
        <div className="globe-spot" />
        <Globe
          mode="spin"
          view="issues"
          country={issue && isGlobeCountry(issue.territory) ? issue.territory : null}
          done={doneShare(rows, ready)}
          ariaLabel={t("globeLabel")}
        />
      </div>

      <nav aria-label={t("breadcrumb")} className="rr-clear flex items-center gap-2.5 text-[13px] text-gray">
        <NavLink href="/issues" className="crumb">
          {t("crumb")}
        </NavLink>
        <span aria-hidden="true">/</span>
        <span className="text-ink">{song.title}</span>
      </nav>

      <article className="dt-hero" aria-label={t("heroLabel")} style={vt("hero")}>
        <div className="min-w-0">
          {issue && (
            <div className="rr-clear mt-[26px] flex flex-wrap items-center gap-3.5">
              <SeverityBadge severity={issue.severity} />
              <span className="readout text-ink!">
                {country} / {issue.society}
              </span>
            </div>
          )}
          <h1 className="font-display dt-title" style={{ ["--fit" as string]: fit }}>
            {words.length > 2 ? (
              <>
                {words.slice(0, Math.ceil(words.length / 2)).join(" ")}
                <br />
                {words.slice(Math.ceil(words.length / 2)).join(" ")}
              </>
            ) : (
              song.title
            )}
          </h1>
          <div className="rr-clear mt-[52px]">
            <p className="num m-0 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-gray">
              <span className="font-bold text-ink">{song.artists}</span>
              <span>{song.iswc ? `ISWC ${song.iswc}` : t("noIswc")}</span>
              {song.isrc && <span>ISRC {song.isrc}</span>}
              {place && place.streams > 0 && (
                <span>{t.rich("streamsIn", { streams: formatInt(place.streams), country: place.territory, strong: (c) => <span className="text-ink">{c}</span> })}</span>
              )}
            </p>
            {issue ? (
              <p className="m-0 mt-3.5 max-w-[720px] text-[22px] leading-[1.45] text-ink">
                {issue.note || te(issue.error_type)} <span className="text-gray">{t(`why.${issue.error_type}`)}</span>
              </p>
            ) : (
              <p className="m-0 mt-3.5 text-[22px] leading-[1.45] text-gray">{t("noIssues")}</p>
            )}
            {others.length > 1 && (
              <div className="mt-5 flex flex-wrap gap-2" role="navigation" aria-label={t("issuesLabel")}>
                {others.map((o) => (
                  <NavLink key={o.issue_id} href={fixHref(o)} className="chip" aria-current={o.issue_id === issue?.issue_id ? "true" : undefined}>
                    <SeverityIcon severity={o.severity} size={10} />
                    {o.territory} · {te(o.error_type)}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        </div>
        {issue && (
          <div className="dt-side">
            <span className="font-display num dt-amt" data-ready={isReady}>
              {formatEur(issue.amount)}
            </span>
            <span className="rr-clear text-[14px] text-gray">
              {t(isReady ? "readyAt" : "blockedAt", { society: issue.society })}
              {issue.missing_share_pct < 100 ? t("ofTheRights", { share: formatPct(issue.missing_share_pct) }) : ""}
            </span>
          </div>
        )}
      </article>

      {issue && (
        <div className="dt-cards">
          {/* Step 1: what is wrong, in a few lines. Only the fields that differ; the rest are one click away. */}
          <section aria-label={t("step1")} className="glass-card flex max-w-[600px] min-w-0 flex-[1_1_380px] flex-col gap-5 px-8 pt-8 pb-8 max-sm:px-5" style={vt("info")}>
            <span className="readout">1 · {t("step1")}</span>
            {register ? (
              <>
                <div>
                  <h2 className="font-display m-0 text-[40px] max-sm:text-[32px]">
                    {issue.error_type === "unregistered" ? t("notRegistered", { society: issue.society }) : t("catalogData")}
                  </h2>
                  <p className="m-0 mt-3 text-[15px] leading-[1.6] text-gray">
                    {issue.error_type === "unregistered" ? t("notRegisteredNote", { society: issue.society, country }) : t(`why.${issue.error_type}`)}
                  </p>
                </div>
                <table className="df">
                  <thead>
                    <tr>
                      <th scope="col">{t("writer")}</th>
                      <th scope="col">IPI</th>
                      <th scope="col" className="text-right!">
                        {t("share")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {song.writers.map((w) => (
                      <tr key={`${w.writer_ipi}-${w.writer_name}`}>
                        <td className="font-bold">{w.writer_name}</td>
                        <td className="num">{w.writer_ipi || "—"}</td>
                        <td className="num text-right">{pct(w.share_pct)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rate !== null && <p className="num m-0 text-[13px] text-gray">{t("assumedRate", { country, rate: formatRate(rate) })}</p>}
              </>
            ) : (
              <Comparison song={song} place={place!} />
            )}
            {!showDoc && (
              <div className="mt-2 flex flex-wrap items-center gap-5">
                <button
                  type="button"
                  className="btn-main h-[60px]! px-10! text-[18px]!"
                  onClick={() => {
                    setAsked(true);
                    mark(true);
                  }}
                >
                  {t("fixThis")}
                </button>
                <span className="max-w-[300px] text-[14px] leading-normal text-gray">{t("fixThisNote", { society: issue.society })}</span>
              </div>
            )}
          </section>

          {/* Step 2 and 3: the request, then sending it (the send buttons sit under its subject). */}
          <section aria-label={t("requestLabel")} className="flex min-w-0 flex-[999_1_600px] flex-col gap-3" style={vt("doc")}>
            <p className="rr-clear m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="readout">2 · {t("step2", { society: issue.society })}</span>
              <span className="text-[13px] text-gray">{t("step2Hint")}</span>
            </p>
            {showDoc ? (
              <RequestDoc
                issue={{ ...issueRef(issue), error_type: issue.error_type, title: song.title, society: issue.society, rank: issue.rank }}
                work={work}
                aside={
                  isReady ? (
                    <>
                      {t("markedReady")}
                      <button type="button" className="btn-text text-[13px]!" onClick={() => setReady([issue.issue_id], false)}>
                        {t("notReadyYet")}
                      </button>
                    </>
                  ) : null
                }
              />
            ) : (
              <div className="glass-card flex min-h-[320px] flex-col items-center justify-center gap-3 border-dashed! border-ink/28! p-10 text-center md:min-h-[480px]">
                <p className="font-display m-0 text-[40px]">{t("yourCorrection")}</p>
                <p className="m-0 max-w-[300px] text-[14px] leading-normal text-gray">{t("yourCorrectionNote")}</p>
              </div>
            )}
          </section>
        </div>
      )}

      {issue && (isReady || register) && (
        <div className="dt-next">
          <p className="num">{open.length ? t("leftText", { amount: formatEur(sum(open)), count: open.length }) : t("allReady", { count: rows.length })}</p>
          {isReady ? (
            <a
              href={next ? fixHref(next) : "/finish"}
              className="btn-main btn-lg"
              onClick={(e) => {
                e.preventDefault();
                haptic("tap");
                const to = issue && nextIssue(rows, ready, issue, loadList()?.cc || null);
                if (to) {
                  setReady([to.issue_id], true);
                  flagNew(to.issue_id);
                  go(fixHref(to));
                } else go("/finish");
              }}
            >
              {next ? t("fixNext") : t("finish")}
            </a>
          ) : (
            <button type="button" className="btn-main btn-lg" onClick={() => mark(true)}>
              {t("markReady")}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/* ---------- catalog vs society (Piesa.dc.html) ---------- */

/** Outlines the characters that differ, when two spellings have the same length ("Mărgineanu" / "Margineanu"). */
function Marked({ value, other }: { value: string; other: string }) {
  if (!value || !other || value === other || [...value].length !== [...other].length) return <>{value}</>;
  const b = [...other];
  return (
    <>
      {[...value].map((ch, i) =>
        ch === b[i] ? (
          ch
        ) : (
          <mark key={i} className="diff-mark">
            {ch}
          </mark>
        ),
      )}
    </>
  );
}

type Row = { field: string; catalog: string; registered: string; differs: boolean; status: string; code?: boolean };

function Comparison({ song, place }: { song: SongDetail["song"]; place: SongDetail["territories"][number] }) {
  const t = useTranslations("comparison");
  const [all, setAll] = useState(false);
  const regs = place.registrations;
  const society = regs[0]?.society ?? place.society;
  const rows = rowsFor(t, song, regs);
  const off = rows.filter((r) => r.differs);
  const same = rows.length - off.length;
  const shown = all ? rows : off;
  return (
    <>
      <div>
        <h2 className="font-display m-0 text-[40px] max-sm:text-[32px]">{t("title", { society })}</h2>
        <p className="m-0 mt-3 text-[15px] leading-[1.6] text-gray">{t("summary", { off: off.length, total: rows.length })}</p>
      </div>
      <table className="d">
        <thead>
          <tr>
            <th scope="col" style={{ width: "30%" }}>
              {t("field")}
            </th>
            <th scope="col" style={{ width: "35%" }}>
              {t("catalog")}
            </th>
            <th scope="col" style={{ width: "35%" }}>
              {t("registeredAt", { society })}
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={`${r.field}-${r.catalog}-${r.registered}`} data-off={all && r.differs}>
              <th scope="row">
                <span className={r.differs ? "text-ink" : ""}>{r.field}</span>
                {r.differs && (
                  <span className="mt-1 flex items-center gap-1.5 text-[12px] font-bold" style={{ color: SEVERITY_COLOR.yellow }}>
                    <SeverityIcon severity="yellow" size={10} />
                    {r.status}
                  </span>
                )}
              </th>
              <td className={`${r.code ? "num" : ""} ${r.differs ? "" : "text-gray"}`}>
                <span className={r.differs ? "font-bold" : ""}>
                  <Marked value={r.catalog} other={r.registered} />
                </span>
              </td>
              <td className={`${r.code ? "num" : ""} ${r.differs ? "" : "text-gray"}`}>
                {r.registered ? <Marked value={r.registered} other={r.catalog} /> : <span className="diff-missing">{t("missing")}</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {same > 0 && (
        <button type="button" className="btn-text self-start text-[13px]!" onClick={() => setAll(!all)} aria-expanded={all}>
          {all ? t("hideMatching") : t("showMatching", { count: same })}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ transform: all ? "rotate(180deg)" : "none" }}>
            <path d="M2.5 4.5 6 8l3.5-3.5" />
          </svg>
        </button>
      )}
    </>
  );
}

function rowsFor(t: ReturnType<typeof useTranslations<"comparison">>, song: SongDetail["song"], regs: Registration[]): Row[] {
  const rows: Row[] = [];
  const reg0 = regs[0];
  const title = reg0?.title ?? "";
  rows.push({ field: t("fields.title"), catalog: song.title, registered: title, differs: norm(title) !== norm(song.title), status: t("statuses.differentTitle") });
  rows.push({ field: t("fields.iswc"), catalog: song.iswc, registered: reg0?.iswc ?? "", differs: (reg0?.iswc ?? "") !== song.iswc, status: t("statuses.missingIswc"), code: true });

  const used = new Set<Registration>();
  for (const w of song.writers) {
    const match =
      regs.find((r) => !used.has(r) && w.writer_ipi && r.writer_ipi === w.writer_ipi) ?? regs.find((r) => !used.has(r) && norm(r.writer_name) === norm(w.writer_name));
    if (match) used.add(match);
    const name = match?.writer_name ?? "";
    const first = w.writer_name.split(" ")[0];
    rows.push({
      field: t("fields.writer"),
      catalog: w.writer_name,
      registered: name,
      differs: !match || name !== w.writer_name,
      status: !match ? t("statuses.missing") : norm(name) === norm(w.writer_name) ? t("statuses.diacritics") : t("statuses.differentName"),
    });
    rows.push({
      field: t("fields.ipi", { name: first }),
      catalog: w.writer_ipi,
      registered: match?.writer_ipi ?? "",
      differs: (match?.writer_ipi ?? "") !== w.writer_ipi,
      status: match?.writer_ipi ? t("statuses.differentIpi") : t("statuses.missingIpi"),
      code: true,
    });
    rows.push({
      field: t("fields.share", { name: first }),
      catalog: pct(w.share_pct),
      registered: match ? pct(match.share_pct) : "",
      differs: !match || match.share_pct !== w.share_pct,
      status: t("statuses.differentShare"),
      code: true,
    });
  }
  for (const r of regs.filter((r) => !used.has(r))) {
    rows.push({ field: t("fields.extraWriter"), catalog: "", registered: `${r.writer_name} (${pct(r.share_pct)})`, differs: true, status: t("statuses.notInCatalog") });
  }
  const total = (xs: (Writer | Registration)[]) => Math.round(xs.reduce((s, x) => s + (x.share_pct ?? 0), 0) * 100) / 100;
  const reg = total(regs);
  rows.push({ field: t("fields.totalShares"), catalog: pct(total(song.writers)), registered: pct(reg), differs: Math.abs(reg - 100) > 0.01, status: t("statuses.not100"), code: true });
  return rows;
}
