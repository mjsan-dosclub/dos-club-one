import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSaveTargetRole, mobileTargetRole } from "@/server/mobile/target-role";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The current target role and roles found with job words: ?q=tester (DC-325). */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 60);
    return Response.json(await mobileTargetRole(me.memberId, q), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Save the target role: { roleId } or { roleId: null } to clear it. Refusals come back as { error, fields }. */
export async function PUT(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await mobileSaveTargetRole(me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") });
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
