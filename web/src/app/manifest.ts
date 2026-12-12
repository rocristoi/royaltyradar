import type { MetadataRoute } from "next";

/** Installable as an app: home screen / dock, its own window, black chrome, opens CSVs. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Royalty Radar",
    short_name: "Royalty Radar",
    description: "Find songwriters' blocked royalties, country by country, and get the requests to fix them.",
    lang: "en",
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
      { name: "Import", short_name: "Import", url: "/import", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Issues", short_name: "Issues", url: "/issues", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
    // Installed on desktop Chromium: "Open with Royalty Radar" on .csv files lands on Import.
    file_handlers: [{ action: "/import", accept: { "text/csv": [".csv"] } }],
    launch_handler: { client_mode: ["navigate-existing", "auto"] },
  } as MetadataRoute.Manifest;
}
