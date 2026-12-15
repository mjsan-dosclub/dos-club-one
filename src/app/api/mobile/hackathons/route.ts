import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileHackathons } from "@/server/mobile/hackathons";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Boards M18 and M24 (Hackathons, Aha picks) for the signed-in phone. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await mobileHackathons(me.memberId), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
