import Link from "next/link";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";


import { ButtonLink } from "@/components/controls";
import { MapCounter } from "@/components/globe/counter";
import { Screen } from "@/components/screen";
import { ApiDown, Fallback, Loading, Money, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { territoryName } from "@/lib/i18n";
import { formatInt, formatRate, percent } from "@/lib/labels";

/** 02 · Map. The globe (mounted in the layout) lands here as a flat map; the panel reads the money. */
export default function MapPage() {
  return (
    <Screen>
      <Loading fallback={<MapFrame />}>
        <Overview />
      </Loading>
    </Screen>
  );
}

/** The space the map takes; the globe draws into it from the layout. */
function MapFrame({ children }: { children?: React.ReactNode }) {
  const t = useTranslations("map");
  return (
    <section aria-label={t("frameLabel")} className="pointer-events-none relative md:h-(--globe-h-map)">
      <div className="h-(--globe-h-map) md:hidden" aria-hidden />
      {children ?? <Fallback className="absolute inset-0 hidden md:grid" />}
    </section>
  );
}

async function Overview() {
  const [[overview, error], t, tn] = await Promise.all([attempt(api.overview()), getTranslations("map"), getTranslations("territories")]);
  if (error) return <ApiDown message={error.message} />;
  if (overview.pending) return <PendingNotice step={overview.pending} />;

  const { settings, societies, dataset } = overview;
  const ranked = [...overview.by_territory].filter((r) => r.blocked_eur > 0).sort((a, b) => b.blocked_eur - a.blocked_eur);
  const reference = overview.territories.find((t) => !ranked.some((r) => r.territory === t));

  return (
    <>
      <MapFrame>
        <div className="pointer-events-auto md:glass flex flex-col justify-between gap-8 pt-6 md:absolute md:inset-y-8 md:right-8 md:w-[38%] md:min-w-[380px] md:px-9 md:pt-8 md:pb-9">
          <div>
            <p className="m-0 text-[15px] text-gray">
              {t("blockedIn", { countries: ranked.length, issues: overview.issue_count })}
            </p>
            <h1 className="m-0 mt-4 font-black">
              <span className="font-display text-figure block tracking-[-0.02em] text-money">
                <MapCounter total={overview.total_eur} />
              </span>
              <span className="font-display mt-2.5 block text-[clamp(24px,2.4vw,32px)]">{t("blocked")}</span>
            </h1>
            <p className="m-0 mt-4 max-w-[420px] text-[16px] leading-normal text-gray">
              {t("lead")}
            </p>
          </div>

          <div className="flex flex-col gap-6">
            <ol className="m-0 list-none p-0">
              {ranked.map((r) => (
                <li key={r.territory} className="border-t border-bone/16">
                  <Link href={`/issues?territory=${r.territory}`} className="press flex flex-col gap-1.5 py-4">
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="font-display text-[22px] md:text-[24px]">{territoryName(tn, r.territory)}</span>
                      <Money value={r.blocked_eur} className="text-[24px] md:text-[28px]" />
                    </span>
                    <span className="num text-[13px] text-gray">
                      {t("countryLine", { issues: r.issues, society: societies[r.territory], share: percent(r.blocked_eur, overview.total_eur) })}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <ButtonLink href="/issues" variant="primary" className="w-full">
              {t("viewAll", { count: overview.issue_count })}
            </ButtonLink>
          </div>
        </div>
      </MapFrame>

      <div className="mt-6 grid gap-x-12 gap-y-6 border-t border-line pt-6 md:mt-5 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3 text-[13px] leading-relaxed text-gray">
          {reference && (
            <p className="m-0">
              {t("reference", { country: territoryName(tn, reference), society: societies[reference] })}
            </p>
          )}
          <p className="m-0">
            {t("formula", { iswc: settings.risk_missing_iswc, title: settings.risk_title })}
          </p>
          <p className="readout m-0 flex flex-wrap gap-x-5 gap-y-1">
            <span>{t("ratePerStream")}</span>
            {overview.territories.map((t) => (
              <span key={t} className="text-bone">
                {t} {formatRate(settings.rates[t] ?? settings.rate_eur_per_stream)}
              </span>
            ))}
          </p>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-4 self-start">
          <div>
            <dt className="text-[13px] text-gray">{t("unmatchedStreams")}</dt>
            <dd className="font-display num m-0 mt-1.5 text-[24px]">
              <Link href="/matches" className="press">
                {formatInt(overview.unmatched_streams)}
              </Link>
            </dd>
          </div>
          {overview.score ? (
            <div>
              <dt className="text-[13px] text-gray">{t("plantedFound")}</dt>
              <dd className="font-display num m-0 mt-1.5 text-[24px]">
                {t("plantedValue", { found: overview.score.found, planted: overview.score.planted })}
              </dd>
            </div>
          ) : (
            <div>
              <dt className="text-[13px] text-gray">{t("songsInCatalog")}</dt>
              <dd className="font-display num m-0 mt-1.5 text-[24px]">{formatInt(dataset.songs)}</dd>
            </div>
          )}
        </dl>
      </div>
    </>
  );
}
