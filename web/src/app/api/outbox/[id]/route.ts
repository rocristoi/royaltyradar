import { proxy } from "../proxy";

export async function GET(_request: Request, { params }: RouteContext<"/api/outbox/[id]">) {
  return proxy(`/api/outbox/${encodeURIComponent((await params).id)}`);
}

/** Undo "I sent it from my email app" (an email sent from the outbox can't be unsent: 409). */
export async function DELETE(_request: Request, { params }: RouteContext<"/api/outbox/[id]">) {
  return proxy(`/api/outbox/${encodeURIComponent((await params).id)}`, { method: "DELETE" });
}
