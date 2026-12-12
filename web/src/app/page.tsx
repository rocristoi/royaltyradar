import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ImportScreen } from "@/components/import-screen";
import { IosInstallHint } from "@/components/ios-install-hint";
import { Notice } from "@/components/ui";
import { api, attempt } from "@/lib/api";
import { TERRITORIES } from "@/lib/types";

// The page waits for its data before it slides in (the loading boundary is in the layout): the slide never
// shows a loader. Allowed to block, on purpose (lib/navigation.tsx).
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("import") };
}

const SOCIETIES = { RO: "UCMR-ADA", DE: "GEMA", TR: "MESAM", FR: "SACEM" } as Record<string, string>;

/** 01 · Import (Main.dc.html). The orange globe turns behind the title; the 3 files are frosted cards over it. */
export default function ImportPage() {
  return (
    <main className="rr-main pg-import">
      <ImportLoaded />
    </main>
  );
}

/** Societies other than the catalog's home one (the first country). */
const foreign = (countries: string[], societies: Record<string, string>) => countries.slice(1).map((c) => societies[c] ?? c);

async function ImportLoaded() {
  const [[overview], t] = await Promise.all([attempt(api.overview()), getTranslations("import")]);
  const countries = overview?.territories ?? [...TERRITORIES];
  const counts = overview?.dataset.counts;
  return (
    <>
      <ImportScreen
        countries={countries}
        societies={foreign(countries, overview?.societies ?? SOCIETIES)}
        current={counts ? counts.catalog + counts.registrations + counts.dsp_usage : null}
      />
      {overview && overview.dataset.warnings.length > 0 && (
        <div className="import-note">
          <Notice title={t("warningsTitle")}>
            <ul className="m-0 list-none space-y-1 p-0">
              {overview.dataset.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Notice>
        </div>
      )}
      <IosInstallHint />
    </>
  );
}
