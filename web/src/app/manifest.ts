import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

import { LOCALE } from "@/i18n/request";

/** Installable as an app: home screen / dock, its own window, black chrome, opens CSVs. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations({ locale: LOCALE, namespace: "meta" });
  return {
    id: "/",
    name: t("appName"),
    short_name: t("appName"),
    description: t("description"),
    lang: LOCALE,
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    background_color: "#000000",
    theme_color: "#000000",
    categories: ["business", "finance", "music", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: t("shortcuts.import"), short_name: t("shortcuts.import"), url: "/import", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: t("shortcuts.issues"), short_name: t("shortcuts.issues"), url: "/issues", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    // Installed on desktop Chromium: "Open with Royalty Radar" on .csv files lands on Import.
    file_handlers: [{ action: "/import", accept: { "text/csv": [".csv"] } }],
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
  } as MetadataRoute.Manifest;
}
