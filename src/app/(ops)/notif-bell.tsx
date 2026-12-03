"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { bellAction, markAllReadAction, openAction, type NotifRow } from "./notification-actions";

const TABS = [["all", "All"], ["unread", "Unread"], ["action", "Needs action"]] as const;
const ago = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};

// The Super Admin bell (canvas 78): latest five, All / Unread / Needs action, Mark all as read, Show all notifications.
export function NotifBell({ unread: u0, action: a0 }: { unread: number; action: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("all");
  const [items, setItems] = useState<NotifRow[] | null>(null);
  const [n, setN] = useState({ unread: u0, action: a0 });
  const [err, setErr] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const load = useCallback(async (t: string) => {
    const r = await bellAction(t).catch(() => ({ ok: false as const, error: "" }));
    if (!r.ok) return setErr(true);
    setErr(false); setItems(r.page.items); setN(r.counts);
  }, []);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  async function go(id: string) {
    const r = await openAction(id);
    if (r.ok) { setOpen(false); router.push(r.href); router.refresh(); }
  }
  async function readAll() { await markAllReadAction(); await load(tab); router.refresh(); }

  return (
    <div className="ops-bell-wrap" ref={box}>
      <button ref={btn} type="button" className="ops-bell" aria-label={`Notifications, ${n.unread} unread`} aria-expanded={open} aria-haspopup="dialog" onClick={() => { const o = !open; setOpen(o); if (o) void load(tab); }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg>
        {n.unread > 0 && <span className="ops-bell-n">{n.unread}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Notifications" className="ops-bell-pop">
          <div className="ops-bell-head"><b>Notifications</b><button type="button" className="one-link zing-linkbtn" onClick={readAll}>Mark all as read</button></div>
          <div className="ops-bell-tabs" role="tablist">
            {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} type="button" className={tab === k ? "on" : undefined} onClick={() => { setTab(k); void load(k); }}>{l}{k === "unread" ? ` · ${n.unread}` : k === "action" ? ` · ${n.action}` : ""}</button>)}
          </div>
          <div className="ops-bell-list">
            {err ? <div className="ops-bell-empty" role="alert">We could not load notifications. <button type="button" className="one-link zing-linkbtn" onClick={() => load(tab)}>Try again</button></div>
              : items === null ? <div className="ops-bell-empty">Loading…</div>
              : items.length === 0 ? <div className="ops-bell-empty">{tab === "all" ? "All caught up. Nothing needs you." : "Nothing here."}</div>
              : items.map((i) => (
                <button key={i.id} type="button" className={`ops-bell-item${i.read ? "" : " unread"}`} onClick={() => go(i.id)}>
                  {!i.read && <span className="ops-dot" aria-hidden="true" />}
                  <span><span className="ops-bell-meta"><span className="one-badge one-badge-muted">{i.moduleLabel}</span> {i.typeLabel} · {ago(i.createdAt)}</span><b>{i.title}</b><span className="one-muted">{i.body}</span></span>
                </button>))}
          </div>
          <div className="ops-bell-foot"><Link className="one-btn" href="/inbox" onClick={() => setOpen(false)}>Show all notifications</Link></div>
        </div>
      )}
    </div>
  );
}
