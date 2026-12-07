import { handleCorporateHook } from "@/server/corporate";
import { hookSecret } from "@/server/signed-hook";

// Called by the OSF server, not by a browser. The HMAC signature in x-corporate-signature is the authentication (DC-231).
export async function POST(req: Request) {
  const r = await handleCorporateHook({ rawBody: await req.text(), signature: req.headers.get("x-corporate-signature"), secret: hookSecret() });
  return Response.json(r.body, { status: r.status });
}
