"use client";
import { useState, useTransition } from "react";
import { resetAdminPasswordAction, type ResetState } from "./actions";

export function ResetPassword({ chapterId, adminName }: { chapterId: string; adminName: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState<ResetState>({});
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  if (state.result) {
    const r = state.result;
    const text = `Username: ${r.adminEmail}\nOne-time password: ${r.oneTimePassword}`;
    return (
      <div role="status" style={{ marginTop: 16 }}>
        <span className="one-badge one-badge-ok">New one-time password</span>
        <p className="one-sub" style={{ margin: "8px 0" }}>Send these details to {r.adminName} yourself, by email. The password is shown only now. {r.adminName} must choose a new password at next sign-in, and any open sessions were ended.</p>
        <div className="one-device one-mono" style={{ lineHeight: 1.7 }}>
          <div>Username: {r.adminEmail}</div>
          <div>One-time password: {r.oneTimePassword}</div>
        </div>
        <div className="one-actions">
          <button className="one-btn" type="button" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}>{copied ? "Copied" : "Copy details"}</button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ marginTop: 16 }}>
      {state.error && <div role="alert" className="one-error" style={{ marginBottom: 8 }}>{state.error}</div>}
      {confirming ? (
        <div className="seat-inline">
          <span className="one-sub">Reset {adminName}&apos;s password? Their current password stops working at once.</span>
          <button className="one-btn" type="button" disabled={pending} onClick={() => start(async () => { setState(await resetAdminPasswordAction(chapterId)); setConfirming(false); })}>{pending ? "Resetting…" : "Yes, reset"}</button>
          <button className="one-btn one-btn-ghost" type="button" onClick={() => setConfirming(false)}>Cancel</button>
        </div>
      ) : (
        <button className="one-btn one-btn-ghost" type="button" onClick={() => setConfirming(true)}>Reset college admin password</button>
      )}
    </div>
  );
}
