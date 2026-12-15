import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSendTeamRequest } from "@/server/mobile/zing-tabs";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Ask a suggested teammate to join your team: { hackathonId, token }. Refusals come back as { error }. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await mobileSendTeamRequest(me.memberId, await req.json().catch(() => ({})));
    return Response.json({ ok: true }, { status: 201, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
