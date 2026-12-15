import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { withdrawIdCard } from "@/server/mobile/renewal";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** Withdraws the claim (the master's box is unticked); the card is deleted with it. An approved claim stays. */
export async function DELETE(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    await withdrawIdCard(me.memberId);
    return Response.json({ ok: true }, { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
