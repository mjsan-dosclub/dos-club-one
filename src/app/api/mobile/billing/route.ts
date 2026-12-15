import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileBilling } from "@/server/mobile/billing";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Board M29 (Billing) for the signed-in phone. 404 for a member whose college pays: they have no Billing. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const b = await mobileBilling(me.memberId);
    return b ? Response.json(b, { headers: noStore }) : Response.json({ error: "not_available" }, { status: 404, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
