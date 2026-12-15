import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileHackathon } from "@/server/mobile/hackathons";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M20 (Hackathon detail) for the signed-in phone. 404 when the event is not listed. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await ctx.params;
  try {
    const d = await mobileHackathon(me.memberId, id);
    return d ? Response.json(d, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
