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
    <div className="max-w-[640px] pt-10 md:pt-24">
      <h1 className="font-display m-0 text-[clamp(40px,6vw,56px)]">{t("title")}</h1>
      <p className="m-0 mt-4 text-base leading-normal text-gray">{t("body")}</p>
      <OfflineRetry label={t("retry")} />
    </div>
  );
}
