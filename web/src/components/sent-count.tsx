"use client";

import { requestKey, useSentMap, type IssueRef } from "@/lib/requests";

/** " · 3 sent" when any of these requests were marked as sent. */
export function SentCount({ refs }: { refs: IssueRef[] }) {
  const sent = useSentMap();
  const n = refs.filter((r) => sent[requestKey(r)]).length;
  return n > 0 ? <> · {n} sent</> : null;
}
