"use client";
import { useState } from "react";

/** Downloads the PDF made from live data. Shows the Generating state while it is prepared. */
export function DownloadButton({ enabled, fileName }: { enabled: boolean; fileName: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/passport/pdf", { cache: "no-store" });
      if (!r.ok) throw new Error(await r.text());
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: fileName });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "We could not make your PDF. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className="one-btn" disabled={!enabled || busy} onClick={go}>{busy ? "Preparing…" : "Download PDF"}</button>
      {busy && <p role="status" className="one-help">Preparing your PDF. This takes a few seconds. The download starts on its own.</p>}
      {error && <p role="alert" className="one-error">{error}</p>}
    </>
  );
}
