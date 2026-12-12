import type { Metadata } from "next";
import { Suspense } from "react";

import { IosInstallHint } from "@/components/ios-install-hint";
import { Screen } from "@/components/screen";
import { Fallback, Notice } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { api, attempt } from "@/lib/api";

export const metadata: Metadata = { title: "Import" };

/** 01 · Import. The globe spins behind the heading (it lives in the layout). */
export default function ImportPage() {
  return (
    <Screen>
      <section aria-label="Încarcă fișierele" className="pointer-events-none relative flex h-(--globe-h-import) flex-col justify-center">
        <h1 className="font-display text-hero m-0 tracking-[-0.02em]">
          Încarcă
          <br />
          catalogul
        </h1>
        <p className="m-0 mt-5 max-w-[420px] text-base leading-normal text-gray md:text-[17px]">
          Royalty Radar compară catalogul cu ce e înregistrat la organismele de colectare și cu ce s-a ascultat, țară cu țară.
        </p>
      </section>

      <Suspense fallback={<Fallback className="min-h-[240px]" />}>
        <Form />
      </Suspense>
    </Screen>
  );
}

async function Form() {
  const [overview] = await attempt(api.overview());
  return (
    <div className="max-w-[880px]">
      <UploadForm current={overview?.dataset.counts ?? null} />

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

      <IosInstallHint />
    </div>
  );
}
