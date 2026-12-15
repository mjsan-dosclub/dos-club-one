import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileConfirmName } from "@/server/mobile/certificates";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Confirm the name printed on certificates: { name }. Refusals come back as { error }. */
export async function PUT(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await mobileConfirmName(me.memberId, await req.json().catch(() => ({})));
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
