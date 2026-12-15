import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { registerMobile } from "@/server/mobile/events";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** One tap on Register from the phone. Same rules as the web button (registration open, one registration, one Zoom job); safe to repeat. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const { id } = await ctx.params;
  if (!/^\d{1,9}$/.test(id)) return Response.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  try {
    const r = await registerMobile(me.memberId, Number(id));
    return Response.json({ ok: true, already: r.already }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
