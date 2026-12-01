import { changeFirstPassword } from "@/server/auth/service";
import { errorResponse, json } from "@/server/http";
import { authPreflight } from "../_shared";

/** POST {newPassword}: a College admin replaces the one-time password at first sign-in (DC-015). Needs the pre-two-step session. */
export async function POST(req: Request) {
  try {
    const pre = await authPreflight(req);
    if (pre instanceof Response) return pre;
    const r = await changeFirstPassword(pre.token, String(pre.body.newPassword ?? ""), pre.meta);
    if (r.status === "no_session") return json({ error: "Your sign-in expired. Start again." }, { status: 401 });
    if (r.status === "weak") return json({ error: r.problem }, { status: 400 });
    if (r.status === "same") return json({ error: "Choose a password different from the one-time password." }, { status: 400 });
    return json({ next: r.next === "enrol" ? "/enrol-2fa" : "/login/totp" });
  } catch (err) {
    return errorResponse(err);
  }
}
