import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { Suspense } from "react";

import { IosInstallHint } from "@/components/ios-install-hint";
import { Fallback, Notice } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { api, attempt } from "@/lib/api";
import { formatInt, formatRate } from "@/lib/labels";

export const metadata: Metadata = { title: "Import" };

/** 01 · Import. The globe spins behind the heading (it lives in the layout). */
export default function ImportPage() {
  return (
    <Screen>
      <section aria-label="Încarcă fișierele" className="pointer-events-none relative flex h-(--globe-h-import) flex-col justify-start pt-4 md:pt-24 md:pl-14">
        <h1 className="font-display text-hero m-0 tracking-[-0.02em]">
          Încarcă
          <br />
          catalogul
        </h1>
        <p className="m-0 mt-6 max-w-[460px] text-[17px] leading-normal md:mt-8 md:text-lg">
          Royalty Radar compară catalogul cu ce e înregistrat la organismele de colectare și cu ce s-a ascultat, țară cu țară.
        </p>
      </section>

      <Suspense fallback={<Fallback className="min-h-[300px]" />}>
        <Form />
      </Suspense>
    </Screen>
  );
}

async function Form() {
  const [overview] = await attempt(api.overview());
  const counts = overview?.dataset.counts ?? null;
  return (
    <>
      <UploadForm current={counts} />

      {overview && overview.dataset.warnings.length > 0 && (
        <div className="mt-8">
          <Notice title="Avertismente la ultimul import">
            <ul className="m-0 list-none space-y-1 p-0">
              {overview.dataset.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Notice>
        </div>
      )}

      {overview && (
        <section aria-label="Setul curent și ipotezele" className="mt-16 grid gap-10 border-t border-line pt-6 md:grid-cols-2">
          <div>
            <h2 className="font-display m-0 text-[32px]">Setul curent</h2>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
              <dt className="text-gray">Sursa</dt>
              <dd className="m-0 text-right font-mono text-[13px]">{overview.dataset.source}</dd>
              <dt className="text-gray">Catalog</dt>
              <dd className="num m-0 text-right">{formatInt(overview.dataset.counts.catalog)} rânduri</dd>
              <dt className="text-gray">Înregistrări</dt>
              <dd className="num m-0 text-right">{formatInt(overview.dataset.counts.registrations)} rânduri</dd>
              <dt className="text-gray">Ascultări</dt>
              <dd className="num m-0 text-right">{formatInt(overview.dataset.counts.dsp_usage)} rânduri</dd>
              <dt className="text-gray">Piese</dt>
              <dd className="num m-0 text-right">{formatInt(overview.dataset.songs)}</dd>
            </dl>
          </div>
          <div>
            <h2 className="font-display m-0 text-[32px]">Ipoteze</h2>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
              {Object.entries(overview.settings.rates).map(([t, rate]) => (
                <div key={t} className="contents">
                  <dt className="text-gray">Tarif pe ascultare, {t}</dt>
                  <dd className="num m-0 text-right">{formatRate(rate)}</dd>
                </div>
              ))}
              <dt className="text-gray">În risc fără ISWC / cu alt titlu</dt>
              <dd className="num m-0 text-right">
                {overview.settings.risk_missing_iswc}% / {overview.settings.risk_title}%
              </dd>
              <dt className="text-gray">Titlu potrivit automat de la</dt>
              <dd className="num m-0 text-right">{overview.settings.fuzzy_high}</dd>
              <dt className="text-gray">Decide AI-ul între</dt>
              <dd className="num m-0 text-right">
                {overview.settings.fuzzy_low}–{overview.settings.fuzzy_high}
              </dd>
              <dt className="text-gray">Model</dt>
              <dd className="m-0 text-right font-mono text-[13px]">{overview.settings.model}</dd>
            </dl>
          </div>
        </section>
      )}

      <IosInstallHint />
    </>
  );
}
