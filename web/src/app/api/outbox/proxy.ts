import { API_URL, unreachable } from "@/lib/api";

/**
 * The demo outbox lives in the Python API, which the browser never reaches directly:
 * these Route Handlers pass requests through and pass the answer (status, JSON or file) back.
 */
export async function proxy(path: string, init: RequestInit = {}, pass: string[] = ["content-type"]): Promise<Response> {
  let upstream: Response;
  try {
    upstream = await fetch(`${API_URL}${path}`, { ...init, cache: "no-store" });
  } catch {
    return Response.json({ detail: await unreachable() }, { status: 503 });
  }
  const headers = new Headers({ "cache-control": "no-store" });
  for (const h of pass) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(upstream.body, { status: upstream.status, headers });
}
