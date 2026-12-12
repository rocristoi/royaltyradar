import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { IosInstallHint } from "@/components/ios-install-hint";
import { Screen } from "@/components/screen";
import { Fallback, Loading, Notice } from "@/components/ui";
import { UploadForm } from "@/components/upload-form";
import { api, attempt } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("import") };
}

/** 01 · Import. The globe spins behind the heading (it lives in the layout). */
export default function ImportPage() {
  const t = useTranslations("import");
  return (
    <Screen>
      <section aria-label={t("sectionLabel")} className="pointer-events-none relative flex h-(--globe-h-import) flex-col justify-center">
        <h1 className="font-display text-hero m-0 tracking-[-0.02em]">
          {t("titleLine1")}
          <br />
          {t("titleLine2")}
        </h1>
        <p className="m-0 mt-5 max-w-[420px] text-base leading-normal text-gray md:text-[17px]">
          {t("lead")}
        </p>
      </section>

      <Loading fallback={<Fallback className="min-h-[240px]" />}>
        <Form />
      </Loading>
    </Screen>
  );
}

async function Form() {
  const [[overview], t] = await Promise.all([attempt(api.overview()), getTranslations("import")]);
  return (
    <div className="max-w-[880px]">
      <UploadForm current={overview?.dataset.counts ?? null} />

      {overview && overview.dataset.warnings.length > 0 && (
        <div className="mt-8">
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
    </div>
  );
}
