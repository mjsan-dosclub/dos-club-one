import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSaveSkillLevels, mobileSkillLevels } from "@/server/mobile/skill-levels";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The student's skills with levels, the level names and the catalog (DC-313). */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileSkillLevels(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Save the student's own levels: { ratings: [{ code, level }] }. Refusals come back as { error, fields }. */
export async function PUT(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await mobileSaveSkillLevels(me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
