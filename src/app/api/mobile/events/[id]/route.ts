import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileEventDetail } from "@/server/mobile/events";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Board M10 (Event detail) for the signed-in phone. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await ctx.params;
  if (!/^\d{1,9}$/.test(id)) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const d = await mobileEventDetail(me.memberId, Number(id));
    return d ? Response.json(d, { headers: { "Cache-Control": "no-store" } }) : Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
