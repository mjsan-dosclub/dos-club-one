import { handleJoiningHook } from "@/server/joining-webhook";

// Called by the Open Source Friday site, not by a browser. The HMAC signature is the authentication.
export async function POST(req: Request) {
  const r = await handleJoiningHook({ rawBody: await req.text(), signature: req.headers.get("x-joining-signature"), secret: process.env.JOINING_WEBHOOK_SECRET });
  return Response.json(r.body, { status: r.status });
}
