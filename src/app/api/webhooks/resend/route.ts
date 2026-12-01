import { handleResendWebhook } from "@/server/email/bounces";

// Called by Resend, not by a browser: no cookie, no origin check. The Svix signature is the authentication.
export async function POST(req: Request) {
  const rawBody = await req.text();
  const r = await handleResendWebhook({
    rawBody,
    id: req.headers.get("svix-id") ?? "",
    timestamp: req.headers.get("svix-timestamp") ?? "",
    signature: req.headers.get("svix-signature") ?? "",
    secret: process.env.RESEND_WEBHOOK_SECRET,
  });
  return Response.json(r.body, { status: r.status });
}
