import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileRenewal } from "@/server/mobile/renewal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Boards M26 to M28 (Renew) for the signed-in phone. 404 for a student whose college holds the seat. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const r = await mobileRenewal(me.memberId);
    return r ? Response.json(r, { headers: noStore }) : Response.json({ error: "not_available" }, { status: 404, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
