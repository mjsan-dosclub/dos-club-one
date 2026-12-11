import { handleOsfStatus } from "@/server/osf-email";
import { hookSecret } from "@/server/signed-hook";

// Called by the OSF server. The signature in x-osf-email-signature is the HMAC of the campaign id (DC-231).
export async function GET(req: Request) {
  const u = new URL(req.url);
  const r = await handleOsfStatus({ campaignId: u.searchParams.get("campaign"), cursor: u.searchParams.get("cursor"), signature: req.headers.get("x-osf-email-signature"), secret: hookSecret() });
  return Response.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
}
