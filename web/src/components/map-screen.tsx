"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Globe, useMoneyCounter } from "@/components/globe/Globe";
import { territoryName } from "@/lib/i18n";
import { blocked, claimable, doneShare, isGlobeCountry, sum, type GlobeCountry, type IssueRow } from "@/lib/issues";
import { formatEur, formatRate, percent } from "@/lib/labels";
import { NavLink, useScreenReady } from "@/lib/navigation";
import { useReady } from "@/lib/progress";
import { useToday } from "@/lib/today";

export function MapScreen({
  rows,
  territories,
  societies,
  rates,
  defaultRate,
  score,
}: {
  rows: IssueRow[];
  territories: string[];
  societies: Record<string, string>;
  rates: Record<string, number>;
  defaultRate: number;
  score: { found: number; planted: number } | null;
}) {
  useScreenReady();
  const t = useTranslations("map");
  const tn = useTranslations("territories");
  const ready = useReady();
  const today = useToday();
  const [hint, setHint] = useState<GlobeCountry | null>(null);

  const open = blocked(rows, ready);
  const total = sum(rows);
  const left = sum(open);
  const counter = useMoneyCounter(Math.round(left));
  const clean = rows.length === 0;

  // One card per country that has issues, the largest amount first.
  const lands = territories
    .filter((c) => rows.some((r) => r.territory === c))
    .map((cc) => {
      const list = rows.filter((r) => r.territory === cc);
      const openHere = blocked(rows, ready, cc);
      const fixed = list.length - openHere.length;
      const largest = (openHere[0] ?? list[0])!;
      return { cc, list, open: openHere, fixed, all: sum(list), left: sum(openHere), claim: sum(claimable(rows, ready, cc)), largest };
    })
    .sort((a, b) => b.all - a.all);
  const home = territories.find((c) => !rows.some((r) => r.territory === c)) ?? territories[0];

  const n = open.length;
  const intro = clean
    ? t("introClean", { countries: lands.length ? lands.map((l) => territoryName(tn, l.cc)).join(", ") : territories.slice(1).map((c) => territoryName(tn, c)).join(", ") })
    : n === 0
      ? t("introDone", { count: rows.length, total: formatEur(total) })
      : t("intro") + " " + (n === rows.length ? t("introAll", { issues: n, countries: lands.length }) : t("introLeft", { count: n }));

  const main = clean
    ? { href: "/", text: t("uploadNew") }
    : n === 0
      ? { href: "/finish", text: t("finish") }
      : { href: "/issues", text: t("seeAll", { count: rows.length }) };

  return (
    <>
      <div className="stage">
        <div className="hero-sky">
          <div className="globe-spot" />
          <Globe mode="spin" view="map" hint={hint} done={clean ? [1, 1, 1] : doneShare(rows, ready)} ariaLabel={t("globeLabel")} />
        </div>
        <section aria-label={t("sectionLabel")} className="hero-copy">
          <div className="readout hero-readout">
            {score && (
              <>
                <span>{t("plantedFound")}</span>
                <b>{t("plantedValue", { found: score.found, planted: score.planted })}</b>
                <span aria-hidden>·</span>
              </>
            )}
            <span>{t("scanComplete")}</span>
            <b>{today}</b>
          </div>
          <h1 className="font-display hero-title m-0">
            <span className={`num relative z-[1] mr-[0.035em] ${left > 0 || clean ? "text-money" : "text-ink"}`}>{formatEur(counter)}</span>
            <br />
            {n === 0 && !clean ? t("toClaim") : t("blocked")}
          </h1>
          <div className="hero-foot">
            <p className="hero-lead rr-clear num text-right">{intro}</p>
          </div>
        </section>

        {lands.length > 0 && (
          <section aria-label={t("byCountry")} className="card-row" style={{ ["--n" as string]: Math.min(lands.length, 3) }}>
            {lands.map((l) => {
              const name = territoryName(tn, l.cc);
              const society = societies[l.cc] ?? l.cc;
              const point = () => setHint(isGlobeCountry(l.cc) ? l.cc : null);
              return (
                <NavLink
                  key={l.cc}
                  href={`/issues?territory=${l.cc}`}
                  className="glass-card map-card"
                  aria-label={t("cardLabel", { country: name, count: l.list.length })}
                  onMouseEnter={point}
                  onMouseLeave={() => setHint(null)}
                  onFocus={point}
                  onBlur={() => setHint(null)}
                >
                  <svg className="map-go" width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="#111110" strokeWidth="2" aria-hidden="true">
                    <path d="M3 11h15M12 5l6 6-6 6" />
                  </svg>
                  <div>
                    <h2 className="font-display card-name">{name}</h2>
                    <p className="num card-text">
                      {l.fixed
                        ? t("cardReady", { fixed: l.fixed, count: l.list.length, claim: formatEur(l.claim) })
                        : t("cardText", { count: l.list.length, society, share: percent(l.all, total) })}
                    </p>
                  </div>
                  <div>
                    <span className={`font-display num card-amt ${l.left > 0 ? "text-money" : "text-ink"}`}>{formatEur(l.left)}</span>
                    <p className="num card-foot">
                      <span>
                        {t.rich("largest", {
                          song: l.largest.title,
                          amount: formatEur(l.largest.amount),
                          b: (chunks) => <b>{chunks}</b>,
                        })}
                      </span>
                      <span>{t("perStream", { rate: formatRate(rates[l.cc] ?? defaultRate) })}</span>
                    </p>
                  </div>
                </NavLink>
              );
            })}
          </section>
        )}
      </div>

      <div className="page-foot">
        <p className="num">{home ? t("reference", { country: territoryName(tn, home), society: societies[home] ?? home }) : t("ratesAssumed")}</p>
        <NavLink href={main.href} className="btn-main btn-lg">
          {main.text}
        </NavLink>
      </div>
    </>
  );
}
