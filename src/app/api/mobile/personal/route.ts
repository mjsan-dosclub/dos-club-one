import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSavePersonal, mobilePersonal } from "@/server/mobile/personal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The student's personal details (DC-319). */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobilePersonal(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Save the student's personal details. Refusals come back as { error, fields }. */
export async function PUT(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await mobileSavePersonal(me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
