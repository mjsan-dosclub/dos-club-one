"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/components/api";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;

/** Canvas 17 (set up) and 18 (recovery codes). The API issues 10 recovery codes (the canvas six are samples, DC-015). */
export function EnrolSteps({ endpoint = "/api/auth/enrol", restartHref = "/login" }: { endpoint?: string; restartHref?: string }) {
  const router = useRouter();
  const [qr, setQr] = useState<{ qrDataUrl: string; manualKey: string } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ codes: string[]; next: string } | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ qrDataUrl: string; manualKey: string }>(endpoint, { body: { action: "start" } }).then((r) => (r.ok ? setQr(r.data) : setLoadError(r.error)));
  }, [endpoint]);

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ recoveryCodes: string[]; next: string }>(endpoint, { body: { action: "confirm", code } });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setDone({ codes: r.data.recoveryCodes, next: r.data.next });
  }

  if (loadError) {
    return (
      <div className="one-card one-card-md" role="alert">
        <span className="one-badge one-badge-danger">Sign-in expired</span>
        <h3>{loadError}</h3>
        <div className="one-actions"><a className="one-btn" href={restartHref}>Sign in again</a></div>
      </div>
    );
  }

  if (done) {
    const text = done.codes.join("\n");
    return (
      <div className="one-card one-card-rc as-form">
        <div className="one-eyebrow">Two-step verification &middot; step 2 of 2</div>
        <div className="one-title">Save your recovery codes</div>
        <div className="one-sub">Each code works once if you lose your phone. Store them somewhere safe. They are shown only now.</div>
        <ol className="one-codegrid" data-testid="recovery-codes">{done.codes.map((c) => <li key={c}>{c}</li>)}</ol>
        <div className="one-actions" style={{ marginTop: 0 }}>
          <a className="one-btn one-btn-ghost" href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`} download="dos-club-one-recovery-codes.txt">Download</a>
          <button className="one-btn one-btn-ghost" type="button" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}>{copied ? "Copied" : "Copy"}</button>
        </div>
        <label className="one-check" style={{ margin: "16px 0", alignItems: "center" }}>
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          <span>I have saved these codes.<Req /></span>
        </label>
        <button className="one-btn one-btn-block" type="button" disabled={!saved} onClick={() => { router.replace(done.next); router.refresh(); }}>Finish</button>
      </div>
    );
  }

  return (
    <form onSubmit={confirm} noValidate className="one-card one-card-md as-form">
      <div className="one-eyebrow">Required for college admins and Super Admin &middot; step 1 of 2</div>
      <div className="one-title">Set up two-step verification</div>
      <div className="one-sub" style={{ marginBottom: 16 }}>You cannot use the admin pages until this is done.</div>
      <div style={{ display: "flex", gap: 18, alignItems: "center", flexWrap: "wrap" }}>
        <div className="one-qr">{qr ? <Image src={qr.qrDataUrl} alt="QR code for your authenticator app" width={140} height={140} unoptimized /> : <span className="one-sub">Loading…</span>}</div>
        <div style={{ fontSize: 13.5, lineHeight: 1.6, flex: 1, minWidth: 200 }}>
          1. Open an authenticator app.<br />2. Scan this code, or type the key.<br />
          <span className="one-key" data-testid="manual-key">{qr?.manualKey ?? "…"}</span>
        </div>
      </div>
      <div className="one-field" style={{ marginTop: 18 }}>
        <label htmlFor="enrol-code">Enter the 6-digit code to confirm<Req /></label>
        <input id="enrol-code" className="one-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} aria-invalid={!!error} aria-describedby="enrol-help" required />
        <div id="enrol-help" className={error ? "one-error" : "one-help"}>{error ?? "The code changes every 30 seconds."}</div>
      </div>
      <button className="one-btn one-btn-block" type="submit" style={{ marginTop: 16 }} disabled={busy || code.length !== 6 || !qr}>{busy ? "Checking…" : "Confirm and continue"}</button>
    </form>
  );
}
