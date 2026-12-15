import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileSubmitReport } from "@/server/mobile/week-report";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";
import { REPORT_MAX_BYTES } from "@/server/report-file";

const noStore = { "Cache-Control": "no-store" };

/** Send a weekly report: multipart weekNo + file (+ note). Refusals come back as { error }. */
export async function POST(req: Request, ctx: { params: Promise<{ assignmentId: string }> }) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    const { assignmentId } = await ctx.params;
    if (Number(req.headers.get("content-length") ?? 0) > REPORT_MAX_BYTES + 64 * 1024) return Response.json({ error: "Report must be 4 MB or smaller" }, { status: 413, headers: noStore });
    const form = await req.formData().catch(() => null);
    const r = await mobileSubmitReport(me.memberId, assignmentId, form, { userAgent: req.headers.get("user-agent") });
    return Response.json(r, { status: 201, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
