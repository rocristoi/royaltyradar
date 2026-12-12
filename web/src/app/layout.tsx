import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";

import { Account } from "@/components/chrome/account-data";
import { AppBadge, OfflineBar, ServiceWorker } from "@/components/native-layer";
import { Fallback } from "@/components/ui";
import { Nav } from "@/components/nav/Nav";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { Toast } from "@/components/toast/Toast";
import { LOCALE } from "@/i18n/request";
import { api, attempt } from "@/lib/api";
import { RouteWatcher } from "@/lib/navigation";

import "./globals.css";
import "./screens.css";

// Archivo variable with its width axis: 62% for titles and figures, 75% for labels, 100% for the interface.
const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-archivo" });

/** Where the app is served (absolute links in share previews). The live demo unless RR_SITE_URL says otherwise. */
const SITE_URL = process.env.RR_SITE_URL ?? "https://kodianu.koders.ro";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const name = t("appName");
  // Share previews (Open Graph, X): the picture is app/opengraph-image.jpg and app/twitter-image.jpg.
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: name, template: t("titleTemplate") },
    description: t("description"),
    applicationName: name,
    keywords: t("keywords").split(", "),
    creator: name,
    publisher: name,
    category: "music",
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: {
      type: "website",
      siteName: name,
      title: t("shareTitle"),
      description: t("description"),
      locale: "en_US",
    },
    twitter: { card: "summary_large_image", title: t("shareTitle"), description: t("description") },
    appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang={LOCALE} className={archivo.variable}>
      <body className="min-h-dvh bg-white font-sans text-ink antialiased">
        <NextIntlClientProvider>
          {/* One clipped page box: the globe of each page can run up under the nav, never sideways. */}
          <div className="rr-page">
            <Nav account={<Account />} />
            {/* The one loading boundary for the pages. It is already on screen when a page changes, so the
                router keeps the old page until the new one has its data: the slide never shows a loader, and
                React never holds back a reveal (no fallback to replace). Only a cold load shows the loader. */}
            <Suspense fallback={<PageFallback />}>{children}</Suspense>
          </div>
          <Toast />
          <RouteWatcher />
          <OfflineBar />
          <PullToRefresh />
          <ServiceWorker />
          <Suspense fallback={null}>
            <Badge />
          </Suspense>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

function PageFallback() {
  return (
    <main className="rr-main">
      <Fallback className="min-h-[70vh]" />
    </main>
  );
}

/** The installed app's icon shows how many problems were found, like a mail count. */
async function Badge() {
  await connection(); // live data: read at request time, never while the shell is prerendered
  const [overview] = await attempt(api.overview());
  return overview && !overview.pending ? <AppBadge count={overview.issue_count} /> : null;
}
