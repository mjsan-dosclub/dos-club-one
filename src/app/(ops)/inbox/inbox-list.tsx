"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deleteAction, deleteAllReadAction, markAllReadAction, moreAction, openAction, type NotifRow } from "../notification-actions";

type Q = { tab: string; module?: string; type?: string; date?: string };
const clock = (iso: string) => {
  const mins = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000));
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  if (mins < 1440) return `${Math.round(mins / 60)} hour${Math.round(mins / 60) === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
};
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export function InboxList({ initial, total, next: n0, query }: { initial: NotifRow[]; total: number; next: string | null; query: Q }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [count, setCount] = useState(total);
  const [next, setNext] = useState(n0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [asking, setAsking] = useState<NotifRow | null>(null);
  const [msg, setMsg] = useState("");
  const dlg = useRef<HTMLDialogElement>(null);
  const [, start] = useTransition();
  const today = dayKey(new Date().toISOString());

  async function more() {
    setLoading(true); setFailed(false);
    const r = await moreAction({ ...query, cursor: next ?? undefined }).catch(() => ({ ok: false as const, error: "" }));
    setLoading(false);
    if (!r.ok) return setFailed(true); // the rows already on screen stay
    setItems((cur) => [...cur, ...r.page.items]); setCount(r.page.total); setNext(r.page.next);
  }
  async function open(i: NotifRow) {
    const r = await openAction(i.id);
    if (r.ok) { router.push(r.href); router.refresh(); } else setMsg(r.error);
  }
  function ask(i: NotifRow) { setAsking(i); dlg.current?.showModal(); }
  function confirmDelete() {
    const target = asking; if (!target) return;
    dlg.current?.close(); setAsking(null);
    start(async () => {
      const r = await deleteAction(target.id);
      if (r.ok) { setItems((cur) => cur.filter((x) => x.id !== target.id)); setCount((c) => c - 1); router.refresh(); } else setMsg(r.error);
    });
  }
  const groups: [string, NotifRow[]][] = [["Today", items.filter((i) => dayKey(i.createdAt) === today)], ["Earlier", items.filter((i) => dayKey(i.createdAt) !== today)]];
  return (
    <div>
      {msg && <div role="alert" className="one-error">{msg}</div>}
      <div className="one-card inbox-card">
      {groups.map(([label, rows]) => rows.length > 0 && (
        <section key={label} aria-label={label}><h2 className="inbox-group">{label}</h2>
          {rows.map((i) => (
            <article key={i.id} className={`inbox-row${i.read ? "" : " unread"}`}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="ops-bell-meta">{!i.read && <span className="ops-dot" aria-label="Unread" />}<span className="one-badge one-badge-muted">{i.moduleLabel}</span> {i.typeLabel} · {clock(i.createdAt)}{i.needsAction && <span className="one-badge"> Needs action</span>}</div>
                <b>{i.title}</b><div className="one-muted">{i.body}</div>
              </div>
              <div className="zing-actions"><button type="button" className="one-btn" onClick={() => open(i)}>{i.action}</button><button type="button" className="one-btn one-btn-ghost" aria-label={`Delete: ${i.title}`} onClick={() => ask(i)}>Delete</button></div>
            </article>))}
        </section>))}
      </div>
      <p className="one-muted" role="status" style={{ marginTop: 12 }}>Showing {items.length} of {count} notifications</p>
      {next && !failed && <button type="button" className="one-btn one-btn-ghost" disabled={loading} onClick={more}>{loading ? "Loading..." : "Load 20 more"}</button>}
      {failed && <div role="alert" className="one-error">We could not load more. <button type="button" className="one-btn" onClick={more}>Try again</button></div>}
      <dialog ref={dlg} className="inbox-dialog" aria-labelledby="del-h" onClose={() => setAsking(null)}>
        <h3 id="del-h" style={{ marginTop: 0 }}>Delete this notification?</h3><p>{asking?.title}. It is removed for good and the delete is written to the Audit log.</p>
        <div className="one-actions"><button type="button" className="one-btn" onClick={confirmDelete}>Delete</button><button type="button" className="one-btn one-btn-ghost" onClick={() => dlg.current?.close()}>Cancel</button></div>
      </dialog>
    </div>
  );
}

/** Header buttons: Mark all as read and Delete all read (with its own confirm dialog). */
export function ReadButtons() {
  const router = useRouter();
  const dlg = useRef<HTMLDialogElement>(null);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="zing-actions">
      <button type="button" className="one-btn one-btn-ghost" onClick={() => dlg.current?.showModal()}>Delete all read</button>
      <button type="button" className="one-btn one-btn-ghost" disabled={pending} onClick={() => start(async () => { await markAllReadAction(); router.refresh(); })}>Mark all as read</button>
      {msg && <span role="status" className="one-help">{msg}</span>}
      <dialog ref={dlg} className="inbox-dialog" aria-labelledby="dar-h">
        <h3 id="dar-h" style={{ marginTop: 0 }}>Delete all read notifications?</h3><p>Unread items and items that still need action are kept. The delete is written to the Audit log.</p>
        <div className="one-actions"><button type="button" className="one-btn" onClick={() => { dlg.current?.close(); start(async () => { const r = await deleteAllReadAction(); if (r.ok) { setMsg(`${r.deleted} deleted.`); router.refresh(); } }); }}>Delete all read</button><button type="button" className="one-btn one-btn-ghost" onClick={() => dlg.current?.close()}>Cancel</button></div>
      </dialog>
    </div>
  );
}
