import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileEvents } from "@/server/mobile/events";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M09 (Events) for the signed-in phone. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json({ events: await mobileEvents(me.memberId) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
