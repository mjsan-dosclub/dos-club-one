import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileDeleteItem, mobileListKind, mobileUpdateItem } from "@/server/mobile/profile-lists";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };
type Ctx = { params: Promise<{ kind: string; id: string }> };

/** Change one item of the signed-in student (another student's id answers 404). */
export async function PUT(req: Request, ctx: Ctx) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const { kind, id } = await ctx.params;
    await mobileUpdateItem(mobileListKind(kind), me.memberId, id, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, ctx: Ctx) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const { kind, id } = await ctx.params;
    await mobileDeleteItem(mobileListKind(kind), me.memberId, id, { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
