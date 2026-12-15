import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobilePassportStatus } from "@/server/mobile/passport";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The public Passport check for the signed-in member's own passport: { status, passportId, issuedAt } (DC-335). */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobilePassportStatus(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
