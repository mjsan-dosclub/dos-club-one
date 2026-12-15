import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileCommunity } from "@/server/mobile/community";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Board M12 (Tips and hall of fame) for the signed-in phone. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileCommunity(), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
