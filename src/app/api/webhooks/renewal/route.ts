import { handleRenewalHook } from "@/server/renewal-webhook";

// Called by the Open Source Friday site, not by a browser. The HMAC signature is the authentication.
export async function POST(req: Request) {
  const r = await handleRenewalHook({ rawBody: await req.text(), signature: req.headers.get("x-renewal-signature"), secret: process.env.RENEWAL_WEBHOOK_SECRET });
  return Response.json(r.body, { status: r.status });
}
