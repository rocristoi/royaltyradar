import { proxy } from "./proxy";

/** Every request sent, newest first (optional ?issue_id=). */
export async function GET(request: Request) {
  const qs = new URL(request.url).searchParams;
  return proxy(`/api/outbox${qs.size ? `?${qs}` : ""}`);
}

/** Send a request: the API composes the email and queues it. */
export async function POST(request: Request) {
  return proxy("/api/outbox", { method: "POST", headers: { "content-type": "application/json" }, body: await request.text() });
}

/** Empty the demo outbox. */
export async function DELETE() {
  return proxy("/api/outbox", { method: "DELETE" });
}
