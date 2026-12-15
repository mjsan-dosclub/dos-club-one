import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileAddItem, mobileList, mobileListKind } from "@/server/mobile/profile-lists";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };
type Ctx = { params: Promise<{ kind: string }> };

/** The student's items of one Skills section (DC-312), for the phone's edit screen. */
export async function GET(req: Request, ctx: Ctx) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileList(mobileListKind((await ctx.params).kind), me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Add one item. Refusals come back as { error, fields } like the web's API. */
export async function POST(req: Request, ctx: Ctx) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const kind = mobileListKind((await ctx.params).kind);
    return Response.json(await mobileAddItem(kind, me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") }), { status: 201, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
