"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BellIcon } from "../(sign-in)/ui";
import { clearAllNudgesAction, dismissNudgeAction } from "./home/nudge-actions";

export type BellItem = { id: string; title: string; body: string; href: string };

/** Notification bell with a drop-down list (canvas 08, 13): dismiss one, clear all, or show all on the Notifications page. */
export function BellMenu({ items, total }: { items: BellItem[]; total: number }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="one-bell-wrap" ref={box}>
      <button type="button" className="one-bell" aria-haspopup="true" aria-expanded={open} aria-label={total > 0 ? `Notifications, ${total} new` : "Notifications"} onClick={() => setOpen((o) => !o)}>
        <BellIcon />
        {total > 0 && <span className="one-bell-count">{total > 9 ? "9+" : total}</span>}
      </button>
      {open && (
        <div className="one-bell-panel" role="region" aria-label="Notifications">
          <div className="one-bell-head">
            <strong>Notifications</strong>
            {total > 0 && (
              <form action={clearAllNudgesAction}>
                <button type="submit" className="one-bell-link">Clear all</button>
              </form>
            )}
          </div>
          {items.length === 0 ? (
            <p className="one-bell-empty">You are all caught up.</p>
          ) : (
            <ul className="one-bell-list">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} onClick={() => setOpen(false)}>
                    <strong>{n.title}</strong>
                    <span>{n.body}</span>
                  </Link>
                  <form action={dismissNudgeAction}>
                    <input type="hidden" name="id" value={n.id} />
                    <button type="submit" className="one-bell-x" aria-label={`Dismiss: ${n.title}`}>×</button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <Link href="/notifications" className="one-bell-all" onClick={() => setOpen(false)}>Show all</Link>
        </div>
      )}
    </div>
  );
}
