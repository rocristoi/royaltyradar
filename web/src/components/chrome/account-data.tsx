import { Suspense } from "react";

import { AccountMenu } from "@/components/chrome/account";
import { api, attempt } from "@/lib/api";

async function AccountLoaded({ compact }: { compact: boolean }) {
  const [overview] = await attempt(api.overview());
  return <AccountMenu publisher={overview?.publisher ?? null} songs={overview?.dataset.songs ?? null} compact={compact} />;
}

/** The signed-in publisher (from the API's settings), streamed into the nav. */
export function Account({ compact = false }: { compact?: boolean }) {
  return (
    <Suspense fallback={<AccountMenu publisher={null} songs={null} compact={compact} />}>
      <AccountLoaded compact={compact} />
    </Suspense>
  );
}
