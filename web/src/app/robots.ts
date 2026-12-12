import type { MetadataRoute } from "next";

const SITE_URL = process.env.RR_SITE_URL ?? "https://kodianu.koders.ro";

/** Pages may be indexed; the API proxies and the sent-mail outbox may not. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/outbox"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
