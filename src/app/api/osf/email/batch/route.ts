import { handleOsfBatch } from "@/server/osf-email";
import { hookSecret } from "@/server/signed-hook";

// Called by the OSF server, not by a browser. The HMAC signature in x-osf-email-signature is the authentication (DC-231).
export const maxDuration = 60;
export async function POST(req: Request) {
  const r = await handleOsfBatch({ rawBody: await req.text(), signature: req.headers.get("x-osf-email-signature"), secret: hookSecret() });
  return Response.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
}
