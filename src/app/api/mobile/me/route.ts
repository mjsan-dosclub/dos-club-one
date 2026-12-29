import { chapterBlockForToken, memberIdForToken, sessionEndReason } from "@/server/identity/session";
import { endedForToken } from "@/server/mobile/membership";
import { bearerToken, resolveMobileSession } from "@/server/mobile/token";

/** Who the phone is signed in as. A 401 says why (M04 chapter blocked, M05 signed in elsewhere), so the app shows the right screen. */
export async function GET(req: Request) {
  const token = bearerToken(req);
  const me = await resolveMobileSession(token);
  if (me) return Response.json({ id: me.memberId, name: me.name, email: me.email }, { headers: { "Cache-Control": "no-store" } });
  const ended = await sessionEndReason(token);
  if (ended) return Response.json({ reason: "replaced", at: ended.at.toISOString() }, { status: 401 });
  const block = await chapterBlockForToken(token);
  if (block) return Response.json({ reason: `chapter_${block.reason}`, chapter: block.chapterName, ...(block.on ? { at: block.on } : {}) }, { status: 401 });
  if (await endedForToken(await memberIdForToken(token))) return Response.json({ reason: "membership_expired" }, { status: 401 });
  return Response.json({ reason: "invalid" }, { status: 401 });
}
