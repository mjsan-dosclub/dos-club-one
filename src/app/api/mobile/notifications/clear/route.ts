import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { clearNotifications } from "@/server/mobile/notifications";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Clear all of the student's own notifications. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json({ cleared: await clearNotifications(me.memberId) }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
