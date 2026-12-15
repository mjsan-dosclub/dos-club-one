import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { sendIdCard } from "@/server/mobile/renewal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Sends the student ID card: the JPG is the body (content-type image/jpeg); ?degreeLevel= and ?fileName= name it. The claim starts under review. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await sendIdCard(me.memberId, req);
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
