import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OutboxList } from "@/components/outbox/outbox-list";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations("outbox"))("title") };
}

/** The demo outbox: every request sent to a society, as the email that went out. Reached from links, not the nav. */
export default async function OutboxPage() {
  const t = await getTranslations("outbox");
  return (
    <main className="rr-main">
      <h1 className="font-display m-0 text-[clamp(56px,9vw,120px)]">{t("title")}</h1>
      <p className="m-0 mt-4 max-w-[640px] text-[15px] text-gray">{t("demoNote")}</p>
      <OutboxList />
    </main>
  );
}
