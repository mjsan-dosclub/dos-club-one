"use client";
import { useEffect, useState } from "react";
import { BellIcon } from "../../(sign-in)/ui";
import { disablePush, enablePush } from "./push-actions";

const toBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Turn nudge notifications on or off for this browser (DC-076). Hidden where the browser cannot do push. */
export function PushToggle({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<"checking" | "unsupported" | "off" | "on" | "blocked">("checking");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return live && setState("unsupported");
      if (Notification.permission === "denied") return live && setState("blocked");
      const sub = await navigator.serviceWorker.getRegistration("/sw.js").then((r) => r?.pushManager.getSubscription()).catch(() => null);
      if (live) setState(sub ? "on" : "off");
    })();
    return () => { live = false; };
  }, []);

  async function turnOn() {
    setBusy(true); setMsg(null);
    try {
      if ((await Notification.requestPermission()) !== "granted") { setState("blocked"); return; }
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
      const j = sub.toJSON();
      const r = await enablePush({ endpoint: j.endpoint ?? "", p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" });
      if (r.ok) setState("on"); else setMsg(r.error);
    } catch {
      setMsg("Could not turn on notifications in this browser.");
    } finally { setBusy(false); }
  }
  async function turnOff() {
    setBusy(true); setMsg(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) { await disablePush(sub.endpoint); await sub.unsubscribe(); }
      setState("off");
    } finally { setBusy(false); }
  }

  if (state === "checking" || state === "unsupported") return null;
  return (
    <section className="one-card" aria-labelledby="push-h">
      <span className="one-badge one-badge-info one-badge-bell" id="push-h"><BellIcon size={13} /> Notifications</span>
      {state === "on" ? (
        <>
          <h3>Notifications are on</h3>
          <p className="one-muted">We send a short note when there is something new for you. Daily at most.</p>
          <p className="m-gap"><button type="button" className="one-btn one-btn-ghost" onClick={turnOff} disabled={busy}>Turn off</button></p>
        </>
      ) : state === "blocked" ? (
        <>
          <h3>Notifications are blocked</h3>
          <p className="one-muted">Allow notifications for this site in your browser settings, then come back.</p>
        </>
      ) : (
        <>
          <h3>Get a note when something is new</h3>
          <p className="one-muted">New roles, skills for your target role and a nudge after each session. At most one a day.</p>
          <p className="m-gap"><button type="button" className="one-btn" onClick={turnOn} disabled={busy}>{busy ? "Turning on…" : "Turn on notifications"}</button></p>
        </>
      )}
      {msg && <p role="alert" className="one-error">{msg}</p>}
    </section>
  );
}
