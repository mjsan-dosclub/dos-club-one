import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { receiptFileLink } from "@/server/mobile/billing";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** A five-minute link for the phone's browser to download the receipt of one of the student's own paid payments. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await receiptFileLink(me.memberId, (await params).id), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
