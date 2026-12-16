import { logEvent } from "@/lib/log";
import { handleJoiningHook } from "@/server/joining-webhook";

// Why a report was not taken, by status. Only these codes are logged, never the body (DC-357): a lost payment confirmation can be traced without personal data.
const REASON: Record<number, string> = { 400: "bad_request", 401: "bad_signature", 409: "conflict", 503: "not_set_up" };

// Called by the Open Source Friday site, not by a browser. The HMAC signature is the authentication.
export async function POST(req: Request) {
  const r = await handleJoiningHook({ rawBody: await req.text(), signature: req.headers.get("x-joining-signature"), secret: process.env.JOINING_WEBHOOK_SECRET });
  if (r.status === 200) logEvent("joining_report_ok", { status: 200 });
  else logEvent("joining_report_rejected", { status: r.status, reason: REASON[r.status] ?? "other" });
  return Response.json(r.body, { status: r.status });
}
