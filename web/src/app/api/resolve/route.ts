import { API_URL, unreachable } from "@/lib/api";

/**
 * Streams the correction letter from the Python API to the browser.
 * A Route Handler (not a Server Action) because the body arrives piece by piece.
 */
export async function POST(request: Request) {
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}/api/resolve/stream`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return new Response(await unreachable(), { status: 503 });
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(await upstream.text(), { status: upstream.status });
  }
  // x-rr-source / x-rr-language: whether Claude wrote it, and in which language (the template is English only).
  const meta = Object.fromEntries(["x-rr-source", "x-rr-language"].flatMap((h) => (upstream.headers.has(h) ? [[h, upstream.headers.get(h)!]] : [])));
  return new Response(upstream.body, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...meta },
  });
}
