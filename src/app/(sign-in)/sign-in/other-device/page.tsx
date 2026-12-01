import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { timeAgo } from "@/lib/format-time";
import { SIGN_IN_PATHS } from "@/server/identity/callback";
import { describeActiveSession, readTakeoverTicket, TAKEOVER_COOKIE } from "@/server/identity/session";
import { OneShell } from "../../ui";
import { cancelTakeover, continueHere } from "../actions";

export const metadata = { title: { absolute: "Signed in on another device · DOS Club One" } };

export default async function OtherDevicePage() {
  const memberId = readTakeoverTicket((await cookies()).get(TAKEOVER_COOKIE)?.value);
  if (!memberId) redirect(SIGN_IN_PATHS.home);
  const other = await describeActiveSession(memberId);
  return (
    <OneShell>
      <div className="one-main" aria-hidden="true" />
      <div className="one-scrim">
        <div className="one-card one-dialog" role="dialog" aria-modal="true" aria-labelledby="od-title">
          <div className="one-eyebrow">Security</div>
          <h2 id="od-title">You are signed in on another device</h2>
          <p className="one-sub">Your account can be active on one device at a time. If you continue here, the other device is signed out right away.</p>
          {other && (
            <div className="one-device">
              <b>{other.device}</b>
              <br />
              <span className="one-muted">last active {timeAgo(other.lastActiveAt)}</span>
            </div>
          )}
          <div className="one-actions" style={{ marginTop: 0 }}>
            <form action={continueHere}><button className="one-btn" type="submit">Continue here</button></form>
            <form action={cancelTakeover}><button className="one-btn one-btn-ghost" type="submit">Cancel</button></form>
          </div>
          <p className="one-sub" style={{ marginTop: 14, fontSize: 12 }}>Sharing one account between people is against the terms and is flagged for review.</p>
        </div>
      </div>
    </OneShell>
  );
}
