import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileRequestAction } from "@/server/mobile/requests";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Accept, decline, block, cancel or remove: { action }. Refusals come back as { error }. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const { id } = await ctx.params;
    await mobileRequestAction(me.memberId, id, await req.json().catch(() => ({})));
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
