import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSkills } from "@/server/mobile/skills";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Boards M14 to M17 (Skills) for the signed-in phone. 404 until the first-time profile is finished. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const d = await mobileSkills(me.memberId);
    if (!d) return Response.json({ error: "not_available" }, { status: 404, headers: noStore });
    return Response.json(d, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
