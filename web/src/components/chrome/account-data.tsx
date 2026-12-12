import { connection } from "next/server";
import { Suspense } from "react";

import { AccountMenu } from "@/components/chrome/account";
import { api, attempt } from "@/lib/api";

async function AccountLoaded() {
  await connection(); // live data: read at request time, never while the shell is prerendered
  const [overview] = await attempt(api.overview());
  return <AccountMenu publisher={overview?.publisher ?? null} songs={overview?.dataset.songs ?? null} />;
}

/** The signed-in publisher (from the API's settings), streamed into the nav. */
export function Account() {
  return (
    <Suspense fallback={<AccountMenu publisher={null} songs={null} />}>
      <AccountLoaded />
    </Suspense>
  );
}
