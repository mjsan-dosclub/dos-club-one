import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { passportFileLink } from "@/server/mobile/passport";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** A five-minute address for the signed-in member's own Passport PDF. 409 while a required section is missing. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await passportFileLink(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
