import Link from "next/link";
import { Screen } from "@/components/screen";
import { Suspense } from "react";

import { ButtonLink } from "@/components/controls";
import { MapCounter } from "@/components/globe/counter";
import { ApiDown, Fallback, Money, PendingNotice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { formatInt, formatRate, percent, plural, TERRITORY_NAMES } from "@/lib/labels";

/** 02 · Hartă. The globe (mounted in the layout) lands here as a flat map; the panel reads the money. */
export default function MapPage() {
  return (
    <Screen>
      <Suspense fallback={<MapFrame />}>
        <Overview />
      </Suspense>
    </Screen>
  );
}

/** The space the map takes; the globe draws into it from the layout. */
function MapFrame({ children }: { children?: React.ReactNode }) {
  return (
    <section aria-label="Suma blocată pe hartă" className="pointer-events-none relative md:h-(--globe-h-map)">
      <div className="h-(--globe-h-map) md:hidden" aria-hidden />
      {children ?? <Fallback className="absolute inset-0 hidden md:grid" />}
    </section>
  );
}

async function Overview() {
  const [overview, error] = await attempt(api.overview());
  if (error) return <ApiDown message={error.message} />;
  if (overview.pending) return <PendingNotice step={overview.pending} />;

  const { settings, societies, dataset } = overview;
  const ranked = [...overview.by_territory].filter((r) => r.blocked_eur > 0).sort((a, b) => b.blocked_eur - a.blocked_eur);
  const reference = overview.territories.find((t) => !ranked.some((r) => r.territory === t));

  return (
    <>
      <MapFrame>
        <div className="pointer-events-auto md:glass flex flex-col justify-between gap-8 pt-6 md:absolute md:inset-y-9 md:right-9 md:w-[44%] md:min-w-[420px] md:px-11 md:pt-10 md:pb-11">
          <div>
            <p className="m-0 text-[15px] text-gray">
              Blocați în {plural(ranked.length, "țară", "țări")}, din {plural(overview.issue_count, "problemă", "probleme")}
            </p>
            <h1 className="m-0 mt-4 font-black">
              <span className="font-display text-figure block tracking-[-0.02em] text-money">
                <MapCounter total={overview.total_eur} />
              </span>
              <span className="font-display mt-2.5 block text-[clamp(36px,4vw,56px)]">blocați</span>
            </h1>
            <p className="m-0 mt-4 max-w-[420px] text-[16px] leading-normal text-gray">
              Drepturi de autor neîncasate, pentru că potrivirea pieselor s-a rupt între țări.
            </p>
          </div>

          <div className="flex flex-col gap-6">
            <ol className="m-0 list-none p-0">
              {ranked.map((r) => (
                <li key={r.territory} className="border-t border-bone/16">
                  <Link href={`/issues?territory=${r.territory}`} className="press flex flex-col gap-1.5 py-4">
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="font-display text-[clamp(28px,2.6vw,34px)]">{TERRITORY_NAMES[r.territory] ?? r.territory}</span>
                      <Money value={r.blocked_eur} className="text-[clamp(32px,3vw,42px)]" />
                    </span>
                    <span className="num text-[13px] text-gray">
                      {plural(r.issues, "problemă", "probleme")} la {societies[r.territory]}, {percent(r.blocked_eur, overview.total_eur)}% din total
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <ButtonLink href="/issues" variant="primary" className="w-full">
              Vezi cele {plural(overview.issue_count, "problemă", "probleme")}
            </ButtonLink>
          </div>
        </div>
      </MapFrame>

      <div className="mt-6 grid gap-x-12 gap-y-6 border-t border-line pt-6 md:mt-5 md:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-3 text-[13px] leading-relaxed text-gray">
          {reference && (
            <p className="m-0">
              {TERRITORY_NAMES[reference]} ({societies[reference]}) e țara catalogului: înregistrările de acolo sunt referința, așa că rămâne
              neaprinsă pe hartă.
            </p>
          )}
          <p className="m-0">
            € blocați = ascultări × tarif presupus pe țară × cota care nu ajunge la autori. Tarifele sunt ipoteze, nu sume plătite. Fără ISWC sau
            cu alt titlu, presupunem că {settings.risk_missing_iswc}%, respectiv {settings.risk_title}% din bani sunt în risc.
          </p>
          <p className="readout m-0 flex flex-wrap gap-x-5 gap-y-1">
            <span>Tarif pe ascultare</span>
            {overview.territories.map((t) => (
              <span key={t} className="text-bone">
                {t} {formatRate(settings.rates[t] ?? settings.rate_eur_per_stream)}
              </span>
            ))}
          </p>
        </div>
        <dl className="m-0 grid grid-cols-2 gap-x-8 gap-y-4 self-start">
          <div>
            <dt className="text-[13px] text-gray">Ascultări fără piesă</dt>
            <dd className="font-display num m-0 mt-1.5 text-[32px]">
              <Link href="/matches" className="press">
                {formatInt(overview.unmatched_streams)}
              </Link>
            </dd>
          </div>
          {overview.score ? (
            <div>
              <dt className="text-[13px] text-gray">Greșeli plantate găsite</dt>
              <dd className="font-display num m-0 mt-1.5 text-[32px]">
                {overview.score.found} din {overview.score.planted}
              </dd>
            </div>
          ) : (
            <div>
              <dt className="text-[13px] text-gray">Piese în catalog</dt>
              <dd className="font-display num m-0 mt-1.5 text-[32px]">{formatInt(dataset.songs)}</dd>
            </div>
          )}
        </dl>
      </div>
    </>
  );
}
