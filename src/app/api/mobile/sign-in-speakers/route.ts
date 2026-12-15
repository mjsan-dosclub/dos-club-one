import { ipLimit } from "@/server/mobile/limits";
import { errorResponse } from "@/server/http";
import { signInSpeakers } from "@/server/public-stats";

/** Round speaker pictures for the app's first screen (DC-349). Same starred, shown speakers as the web sign-in page; only the id, name and picture address leave the server. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "sign-in-speakers", 60, 60000);
  if (slow) return slow;
  try {
    const list = await signInSpeakers(6);
    return Response.json({ speakers: list.map((s) => ({ id: s.id, name: s.name, photo: s.photo })) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
