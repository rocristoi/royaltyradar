import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // Self-contained server for the Docker image (web/Dockerfile).
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // CSV uploads go through a Server Action to the Python API.
    serverActions: { bodySizeLimit: "20mb" },
    // Offline: navigations, prefetches and Server Actions wait and retry instead of failing (useOffline).
    useOffline: true,
    // Pages seen in the last 5 minutes come back with the data they had: no refetch while they slide in.
    // Uploading a dataset or loading the demo clears this cache (app/actions.ts).
    staleTimes: { dynamic: 300 },
  },
  async redirects() {
    // Import moved to "/" and the map to "/map" with the white redesign (new-design/).
    return [{ source: "/import", destination: "/", permanent: false }];
  },
  async headers() {
    // The service worker must always be revalidated, or an old one keeps serving an old app.
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
