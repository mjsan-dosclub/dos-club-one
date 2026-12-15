import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileRegistrationForm, submitMobileRegistration } from "@/server/mobile/registration";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Board M03 (First-time registration): what the form needs. */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileRegistrationForm(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Save the registration once. A refused form comes back as { ok: false, errors } with status 422, field by field. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const r = await submitMobileRegistration(me.memberId, await req.json().catch(() => ({})));
    return Response.json(r, { status: r.ok ? 200 : 422, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
