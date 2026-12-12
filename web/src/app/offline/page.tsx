import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";

import { OfflineRetry } from "@/components/native-layer";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("meta.titles"))("offline") };
}

/** What the service worker shows for a page it has never cached, when there is no network. */
export default function OfflinePage() {
  const t = useTranslations("offline");
  return (
    <main className="rr-main pg-plain">
      <div className="plain-head max-w-[720px] pt-[54px]">
        <h1 className="font-display hero-title m-0">{t("title")}</h1>
        <p className="m-0 mt-6 text-[17px] leading-normal text-gray">{t("body")}</p>
        <OfflineRetry label={t("retry")} />
      </div>
    </main>
  );
}
