import { ipLimit } from "@/server/mobile/limits";
import { getInvitePreview } from "@/server/identity/invite";

/** What the app's seat-invite screen (M02) shows for a link: the college and the masked email. A used, old or unknown link answers 404 and nothing else. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "invite", 60, 60000);
  if (slow) return slow;
  const token = new URL(req.url).searchParams.get("token");
  const p = await getInvitePreview(token);
  if (!p) return Response.json({ reason: "invalid" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json({ maskedEmail: p.maskedEmail, college: p.college }, { headers: { "Cache-Control": "no-store" } });
}
