import { endMemberSession } from "@/server/identity/session";
import { bearerToken } from "@/server/mobile/token";

export async function POST(req: Request) {
  await endMemberSession(bearerToken(req));
  return new Response(null, { status: 204 });
}
