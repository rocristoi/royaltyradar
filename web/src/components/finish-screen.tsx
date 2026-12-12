"use client";

import { useTranslations } from "next-intl";

import { Globe, useMoneyCounter } from "@/components/globe/Globe";
import { ShareZip } from "@/components/share-zip";
import { territoryName } from "@/lib/i18n";
import { claimable, LETTER_KIND, LETTER_KINDS, sum, type IssueRow } from "@/lib/issues";
import { formatEur } from "@/lib/labels";
import { NavLink, useScreenReady } from "@/lib/navigation";
import { useSentByIssue } from "@/lib/outbox";
import { useReady } from "@/lib/progress";

export function FinishScreen({ rows, territories, societies }: { rows: IssueRow[]; territories: string[]; societies: Record<string, string> }) {
  useScreenReady();
  const t = useTranslations("finish");
  const tn = useTranslations("territories");
  const tk = useTranslations("letterKinds");
  const ready = useReady();
  const sentBy = useSentByIssue();

  // What is ready; opened on its own with nothing ready, it shows everything (as in the design).
  const done = claimable(rows, ready);
  const list = done.length ? done : rows;
  const n = list.length;
  const counter = useMoneyCounter(Math.round(sum(list)));
  const sent = rows.filter((r) => sentBy.has(r.issue_id)).length;

  const orgs = territories
    .map((cc) => ({ cc, list: list.filter((r) => r.territory === cc) }))
    .filter((o) => o.list.length > 0)
    .sort((a, b) => sum(b.list) - sum(a.list));

  return (
    <>
      <div className="stage">
        <div className="hero-sky">
          <div className="globe-spot" />
          <Globe mode="spin" view="import" ariaLabel={t("globeLabel")} />
        </div>
        <section aria-label={t("sectionLabel")} className="hero-copy">
          <div className="readout hero-readout">
            <span>{t("fixed")}</span>
            <b>{t("fixedValue", { fixed: n, count: rows.length })}</b>
          </div>
          <h1 className="font-display hero-title m-0">
            <span className="num">{formatEur(counter)}</span>
            <br />
            {t("toClaim")}
          </h1>
          <div className="hero-foot">
            <p className="hero-lead rr-clear num">
              {rows.length === 0
                ? t("introClean")
                : t("intro", { count: n }) + " " + (n === rows.length ? t("introAll") : t("introRest", { count: rows.length - n }))}
            </p>
          </div>
        </section>

        {orgs.length > 0 && (
          <section aria-label={t("bySociety")} className="card-row" style={{ ["--n" as string]: Math.min(orgs.length, 3) }}>
            {orgs.map((o) => (
              <article key={o.cc} className="glass-card fin-card">
                <div>
                  <h2 className="font-display card-name">{societies[o.cc] ?? o.cc}</h2>
                  <p className="num card-text">{t("letters", { count: o.list.length, country: territoryName(tn, o.cc) })}</p>
                </div>
                <div>
                  <span className="font-display num card-amt text-ink">{formatEur(sum(o.list))}</span>
                  <p className="num card-foot">
                    {LETTER_KINDS.map((k) => [k, o.list.filter((r) => LETTER_KIND[r.error_type] === k).length] as const)
                      .filter(([, c]) => c > 0)
                      .map(([k, c]) => tk(k, { count: c }))
                      .join(", ")}
                  </p>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>

      <div className="page-foot">
        <p>
          {sent === 0 ? t("nothingSent") : t("someSent", { sent, count: rows.length })}{" "}
          {sent > 0 && (
            <>
              <NavLink href="/outbox" className="font-bold text-ink underline underline-offset-4">
                {t("openOutbox")}
              </NavLink>{" "}
              ·{" "}
            </>
          )}
          <NavLink href="/issues" className="font-bold text-ink underline underline-offset-4">
            {t("backToIssues")}
          </NavLink>
        </p>
        {rows.length > 0 && <ShareZip variant="main" label={t("download", { count: rows.length })} />}
      </div>
    </>
  );
}
