"use client";

import { useTranslations } from "next-intl";

import { requestKey, useSentMap, type IssueRef } from "@/lib/requests";

/** " · 3 sent" when any of these requests were marked as sent. */
export function SentCount({ refs }: { refs: IssueRef[] }) {
  const t = useTranslations("issues");
  const sent = useSentMap();
  const n = refs.filter((r) => sent[requestKey(r)]).length;
  return n > 0 ? <>{t("sent", { count: n })}</> : null;
}
