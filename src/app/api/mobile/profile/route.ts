import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileProfile, updateMobileProfile } from "@/server/mobile/profile";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Board M30 (My profile) for the signed-in phone. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileProfile(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Save changes: mobile number, LinkedIn, GitHub and the WhatsApp choice. Anything else is refused. */
export async function PUT(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await updateMobileProfile(me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
