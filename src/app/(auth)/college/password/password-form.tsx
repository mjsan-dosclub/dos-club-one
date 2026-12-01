"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/components/api";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;

/** First sign-in of a College admin: replace the one-time password (DC-015). The canvas has no screen for this, so it follows the sign-in card. */
export function PasswordForm() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = again.length > 0 && pw !== again;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pw !== again) return setError("The two passwords do not match.");
    setBusy(true);
    setError(null);
    const r = await api<{ next: string }>("/api/auth/password", { body: { newPassword: pw } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    router.replace(r.data.next);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="one-card one-card-sm">
      <span className="one-badge one-badge-muted" style={{ marginBottom: 14 }}>Private page</span>
      <div className="one-title" style={{ marginTop: 0 }}>Choose your own password</div>
      <div className="one-sub" style={{ marginTop: 4 }}>The one-time password you were sent works only until you choose a new one.</div>
      <div className="one-stack" style={{ gap: 16, marginTop: 18 }}>
        <div className="one-field">
          <label htmlFor="new-password">New password<Req /></label>
          <input id="new-password" className="one-input" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} aria-describedby="pw-help" required />
          <div id="pw-help" className="one-help">At least 12 characters.</div>
        </div>
        <div className="one-field">
          <label htmlFor="confirm-password">Confirm new password<Req /></label>
          <input id="confirm-password" className="one-input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} aria-invalid={mismatch} required />
          {mismatch && <div className="one-error">The two passwords do not match.</div>}
        </div>
        {error && <div role="alert" className="one-error">{error}</div>}
        <button className="one-btn one-btn-block" type="submit" disabled={busy || pw.length === 0 || again.length === 0}>{busy ? "Saving…" : "Save and continue"}</button>
      </div>
      <div style={{ marginTop: 16 }}>
        <div className="one-notice">
          <div className="one-notice-icon" aria-hidden="true">i</div>
          <div><b>Next: two-step verification</b><span>After this you set up an authenticator app. You cannot use the admin pages until that is done.</span></div>
        </div>
      </div>
    </form>
  );
}
