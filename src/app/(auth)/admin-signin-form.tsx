"use client";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/components/api";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;

export function AdminSignInForm({ portal, title, subtitle }: { portal: "ops" | "college"; title: string; subtitle: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<{ text: string; unknown?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ next: string }>("/api/auth/login", { body: { email, password, portal } });
    setBusy(false);
    if (!r.ok) return setError({ text: r.error, unknown: r.data.code === "not_allowed" });
    router.replace(r.data.next);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="one-card one-card-sm as-form">
      <span className="one-badge one-badge-muted" style={{ marginBottom: 14 }}>Private page</span>
      <div className="one-title" style={{ marginTop: 0 }}>{title}</div>
      <div className="one-sub" style={{ marginTop: 4 }}>{subtitle}</div>
      <div className="one-stack" style={{ gap: 16, marginTop: 18 }}>
        <div className="one-field">
          <label htmlFor="username">Username<Req /></label>
          <input id="username" className="one-input" type="text" autoComplete="username" placeholder="Your admin email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="one-field">
          <label htmlFor="password">Password<Req /></label>
          <input id="password" className="one-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {error && !error.unknown && <div role="alert" className="one-error">{error.text}</div>}
        <button className="one-btn one-btn-block" type="submit" disabled={busy || !email || !password}>{busy ? "Checking…" : "Continue"}</button>
      </div>
      <div style={{ marginTop: 16 }}>
        {error?.unknown ? (
          <div className="one-notice one-notice-danger" role="alert">
            <div className="one-notice-icon" aria-hidden="true">!</div>
            <div><b>Unknown account</b><span>{error.text}</span></div>
          </div>
        ) : (
          <div className="one-notice">
            <div className="one-notice-icon" aria-hidden="true">i</div>
            <div><b>Next: two-step verification</b><span>After your password we ask for the 6-digit code from your authenticator app.</span></div>
          </div>
        )}
      </div>
    </form>
  );
}
