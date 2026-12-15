import { ipLimit } from "@/server/mobile/limits";
import { cookies } from "next/headers";
import { APP_SCHEME, decodeFlow, MOBILE_FLOW_COOKIE } from "@/server/mobile/flow";

const STATUSES = new Set(["ok", "first_time", "other_device", "not_enrolled", "invite_mismatch", "deactivated", "conflict", "chapter_not_started", "chapter_expired", "chapter_suspended", "error"]);

/** The browser lands here at the end of the sign-in and is sent back into the app with the status word, the handoff code and the app's own state. */
export async function GET(req: Request) {
  const slow = await ipLimit(req, "auth-return", 240, 60000);
  if (slow) return slow;
  const jar = await cookies();
  const flow = decodeFlow(jar.get(MOBILE_FLOW_COOKIE)?.value);
  jar.delete(MOBILE_FLOW_COOKIE);
  const q = new URL(req.url).searchParams;
  const status = q.get("status") ?? "error";
  const out = new URLSearchParams({ status: flow && STATUSES.has(status) ? status : "error" });
  if (flow) out.set("state", flow.state);
  if (flow) for (const k of ["code", "chapter", "at", "device", "last"]) { const v = q.get(k); if (v && v.length <= 600) out.set(k, v); }
  return new Response(null, { status: 302, headers: { Location: `${APP_SCHEME}://auth?${out}`, "Cache-Control": "no-store" } });
}
