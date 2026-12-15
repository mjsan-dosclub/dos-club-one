import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { certificateFileLink, isFileKind } from "@/server/mobile/certificates";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** A five-minute link for the phone's browser to download one of the student's own certificates (kind=pdf or png). */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  const kind = new URL(req.url).searchParams.get("kind");
  if (!isFileKind(kind)) return Response.json({ error: "bad_kind" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  try {
    return Response.json(await certificateFileLink(me.memberId, (await params).id, kind), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
