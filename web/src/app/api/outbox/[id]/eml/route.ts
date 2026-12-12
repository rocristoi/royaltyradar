import { proxy } from "../../proxy";

/** The email as a .eml file: opens in any mail app, exactly as the society would receive it. */
export async function GET(_request: Request, { params }: RouteContext<"/api/outbox/[id]/eml">) {
  return proxy(`/api/outbox/${encodeURIComponent((await params).id)}/eml`, {}, ["content-type", "content-disposition"]);
}
