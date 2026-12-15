import { memberLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { mobileAddProject, mobileProjects } from "@/server/mobile/projects";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

const noStore = { "Cache-Control": "no-store" };

/** The student's projects, type names and skill catalog (DC-314). */
export async function GET(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileProjects(me.memberId), { headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Add a project. Refusals come back as { error, fields }. */
export async function POST(req: Request) {
  const me = await resolveMobileSession(bearerToken(req));
  const slow = me ? await memberLimit(me.memberId, req) : null;
  if (slow) return slow;
  if (!me) return Response.json({ reason: "invalid" }, { status: 401, headers: noStore });
  try {
    return Response.json(await mobileAddProject(me.memberId, await req.json().catch(() => ({})), { userAgent: req.headers.get("user-agent") }), { status: 201, headers: noStore });
  } catch (e) {
    return errorResponse(e);
  }
}
