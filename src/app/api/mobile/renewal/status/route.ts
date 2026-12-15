import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { paymentStatus } from "@/server/mobile/renewal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The result of one of the member's own renewals (?id=): CONFIRMING, PAID, NOT_PAID or CANCELLED. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(id)) return Response.json({ error: "Unknown renewal." }, { status: 404, headers: noStore });
    return Response.json(await paymentStatus(me.memberId, id), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
