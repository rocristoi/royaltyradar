import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { Account } from "@/components/chrome/account-data";
import { MobileBar, TabBar, TopNav } from "@/components/chrome/app-chrome";
import { GlobeFeed } from "@/components/globe/globe-feed";
import { GlobeStage } from "@/components/globe/globe-stage";
import { AppBadge, OfflineBar, ServiceWorker } from "@/components/native-layer";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { LOCALE } from "@/i18n/request";
import { api, attempt } from "@/lib/api";

import "./globals.css";

// Archivo variable with its width axis: 62% for titles and figures, 100% for the interface.
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    title: { default: t("appName"), template: t("titleTemplate") },
    description: t("description"),
    applicationName: t("appName"),
    appleWebApp: { capable: true, title: t("appName"), statusBarStyle: "black-translucent" },
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#000000",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={LOCALE} className={archivo.variable}>
      <body className="min-h-dvh font-sans">
        <NextIntlClientProvider>
          <TopNav account={<Account />} />
          <MobileBar account={<Account compact />} />
          <div className="relative mx-auto w-full max-w-[1440px] px-[max(1.25rem,var(--safe-left))] md:px-12 md:pt-[100px]">
            {/* The one globe: it stays mounted across routes and only changes mode. */}
            <div className="absolute inset-x-[max(1.25rem,var(--safe-left))] top-0 md:inset-x-12 md:top-[100px]">
              <Suspense fallback={null}>
                <GlobeStage />
              </Suspense>
            </div>
            <Suspense fallback={null}>
              <GlobeData />
            </Suspense>
            <main className="pb-chrome relative z-10 pt-6 md:pt-0">{children}</main>
          </div>
          <TabBar />
          <OfflineBar />
          <PullToRefresh />
          <ServiceWorker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

/** Feeds the globe the per-country totals; re-renders after an upload (Server Actions refresh). */
async function GlobeData() {
  const [overview] = await attempt(api.overview());
  if (!overview || overview.pending) return <GlobeFeed data={null} />;
  const badge = <AppBadge count={overview.issue_count} />;
  const rows = overview.territories.map(
    (t) => overview.by_territory.find((r) => r.territory === t) ?? { territory: t, blocked_eur: 0, issues: 0, songs: 0 },
  );
  const key = `${overview.dataset.source}:${Math.round(overview.total_eur)}:${overview.issue_count}:${overview.dataset.counts.dsp_usage}`;
  return (
    <>
      <GlobeFeed data={{ rows, total: overview.total_eur, key }} />
      {badge}
    </>
  );
}
