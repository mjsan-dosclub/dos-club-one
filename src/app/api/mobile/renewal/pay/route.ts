import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { startPayment } from "@/server/mobile/renewal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Continue to payment: { yearOfStudy } makes the waiting renewal and returns { id, url }, the payment page for the phone's browser. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const body = (await req.json().catch(() => ({}))) as { yearOfStudy?: unknown };
    return Response.json(await startPayment(me.memberId, body.yearOfStudy), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
