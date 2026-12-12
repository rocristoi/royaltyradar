import { getTranslations } from "next-intl/server";

import { LOCALE } from "@/i18n/request";
import { API_URL, unreachable } from "@/lib/api";

/** All corrections as one zip (one letter per issue + index.csv), proxied from the Python API. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/corrections.zip?${searchParams}`, { cache: "no-store" });
  } catch {
    return new Response(await unreachable(), { status: 503 });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(await upstream.text(), { status: upstream.status });
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": "application/zip",
      "content-disposition":
        upstream.headers.get("content-disposition") ??
        `attachment; filename="${(await getTranslations({ locale: LOCALE, namespace: "share" }))("fileName")}"`,
      "cache-control": "no-store",
    },
  });
}
