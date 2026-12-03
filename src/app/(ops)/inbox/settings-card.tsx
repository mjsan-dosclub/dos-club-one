"use client";
import { useState, useSyncExternalStore, useTransition } from "react";
import { saveSettingsAction, subscribeAction, unsubscribeAction } from "../notification-actions";

const toBytes = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  return Uint8Array.from(atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
};
const CHOICES: [number, string][] = [[30, "30 days"], [60, "60 days"], [90, "90 days"], [180, "180 days"], [0, "Keep until I delete"]];

export function SettingsCard({ retentionDays, pushEnabled, publicKey, hasBrowser }: { retentionDays: number; pushEnabled: boolean; publicKey: string; hasBrowser: boolean }) {
  const [days, setDays] = useState(retentionDays);
  const [push, setPush] = useState(pushEnabled);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [browser, setBrowser] = useState(hasBrowser);
  // Only the browser can say whether push works; the server render assumes it does not, so nothing flickers in wrongly.
  const canPush = useSyncExternalStore(() => () => undefined, () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!publicKey, () => false);

  async function allowBrowser() {
    try {
      if ((await Notification.requestPermission()) !== "granted") return setMsg({ ok: false, text: "Notifications are blocked in this browser." });
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(publicKey) }));
      const j = sub.toJSON();
      const r = await subscribeAction({ endpoint: j.endpoint ?? "", p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" });
      if (r.ok) { setBrowser(true); setMsg({ ok: true, text: "Push is allowed in this browser." }); } else setMsg({ ok: false, text: r.error });
    } catch { setMsg({ ok: false, text: "Could not turn on push in this browser." }); }
  }
  async function stopBrowser() {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await unsubscribeAction(sub.endpoint); await sub.unsubscribe(); }
    setBrowser(false);
  }
  return (
    <section className="one-card" aria-labelledby="ns-h"><h3 id="ns-h" style={{ marginTop: 0 }}>Notification settings</h3>
      <div className="one-field"><label htmlFor="ns-days">Keep read notifications for</label>
        <select id="ns-days" className="one-input" value={days} onChange={(e) => setDays(Number(e.target.value))}>{CHOICES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <p className="one-help">Choices: 30, 60, 90, 180 days or Keep until I delete. Unread and Needs action items are never removed automatically.</p></div>
      <div className="zing-row"><div><b>Push notifications</b><div className="one-help">Every notification also goes to your phone as a push message. Turn it off for yourself here.</div></div>
        <label><input type="checkbox" role="switch" checked={push} onChange={(e) => setPush(e.target.checked)} /> {push ? "On" : "Off"}</label></div>
      {canPush && (browser ? <p className="one-help">This browser receives push. <button type="button" className="one-link zing-linkbtn" onClick={stopBrowser}>Stop on this browser</button></p> : push && <p><button type="button" className="one-btn one-btn-ghost" onClick={allowBrowser}>Allow push in this browser</button></p>)}
      {msg && <div role={msg.ok ? "status" : "alert"} className={msg.ok ? "flash" : "one-error"}>{msg.text}</div>}
      <div className="one-actions"><button type="button" className="one-btn" disabled={pending} onClick={() => start(async () => { const r = await saveSettingsAction({ retentionDays: days, pushEnabled: push }); setMsg(r.ok ? { ok: true, text: "Settings saved." } : { ok: false, text: r.error }); })}>Save settings</button></div>
    </section>
  );
}
