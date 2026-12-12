import type { MetadataRoute } from "next";

const SITE_URL = process.env.RR_SITE_URL ?? "https://kodianu.koders.ro";

/** The flow's main pages. Song pages depend on the uploaded data, so they are left out. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/map`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/issues`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/matches`, changeFrequency: "weekly", priority: 0.6 },
  ];
}
