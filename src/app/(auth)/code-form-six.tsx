"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/components/api";

/** Canvas 16: six boxes for the authenticator code. One real input sits over the boxes, so typing, paste and one-time-code autofill all work. */
export function CodeFormSix({ endpoint, kind, restartHref = "/login" }: { endpoint: string; kind: "totp" | "recovery"; restartHref?: string }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [focus, setFocus] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await api<{ next: string }>(endpoint, { body: { code } });
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      setLeft(typeof r.data.attemptsLeft === "number" ? r.data.attemptsLeft : null);
      if (kind === "totp") setCode("");
      if (r.status === 401 && r.error.includes("expired")) setTimeout(() => router.push(restartHref), 1500);
      return;
    }
    router.replace(r.data.next);
    router.refresh();
  }

  const ready = kind === "totp" ? code.length === 6 : code.length >= 10;
  const msg = error ? (left !== null ? `That code is not right. ${left} attempt${left === 1 ? "" : "s"} left.` : error) : null;
  return (
    <form onSubmit={submit} noValidate className="one-card one-card-sm as-form">
      <span className="one-badge one-badge-muted" style={{ marginBottom: 14 }}>Private page</span>
      <div className="one-title" style={{ marginTop: 0 }}>{kind === "totp" ? "Enter your 6-digit code" : "Use a recovery code"}</div>
      <div className="one-sub" style={{ marginTop: 4 }}>{kind === "totp" ? "Open your authenticator app and enter the current code." : "Enter one of the recovery codes you saved. Each works once."}</div>
      <div className="one-stack" style={{ gap: 16, marginTop: 18 }}>
        {kind === "totp" ? (
          <div className="one-boxes">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={`one-box${error ? " one-box-error" : focus && i === Math.min(code.length, 5) ? " one-box-active" : ""}`} aria-hidden="true">{code[i] ?? ""}</div>
            ))}
            <input aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} autoFocus required />
          </div>
        ) : (
          <div className="one-field">
            <label htmlFor="recovery">Recovery code</label>
            <input id="recovery" className="one-input one-mono" autoComplete="off" maxLength={11} placeholder="XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoFocus required />
          </div>
        )}
        {msg && <div role="alert" className="one-error" style={{ textAlign: "center", fontSize: 12.5 }}>&#9888; {msg}</div>}
        <button className="one-btn one-btn-block" type="submit" disabled={busy || !ready}>{busy ? "Checking…" : "Verify"}</button>
        <Link className="one-btn one-btn-link one-btn-block" href={kind === "totp" ? "/login/recovery" : "/login/totp"}>{kind === "totp" ? "Use a recovery code" : "Use my authenticator code"}</Link>
      </div>
      <div style={{ marginTop: 16 }}>
        <div className="one-notice one-notice-warn">
          <div className="one-notice-icon" aria-hidden="true">!</div>
          <div><b>Too many wrong codes lock this account</b><span>After 5 wrong codes the account is locked for 15 minutes and Super Admin is told.</span></div>
        </div>
      </div>
    </form>
  );
}
