import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileTeam } from "@/server/mobile/zing-tabs";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M21 (Find your team) for the signed-in phone. Read only. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await mobileTeam(me.memberId, new URL(req.url).searchParams.get("h")), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
