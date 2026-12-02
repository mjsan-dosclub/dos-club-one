"use client";
import { useEffect, useRef, useState } from "react";
import { signOutMember } from "../(sign-in)/sign-in/actions";

/** The signed-in student (name, role, avatar). Opens a small menu with Sign out. */
export function UserMenu({ name, initials }: { name: string; initials: string }) {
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
      <button type="button" className="one-user" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="one-app-who"><span>{name}</span><span className="one-mono one-muted">Student</span></span>
        <span className="one-avatar" aria-hidden="true">{initials}</span>
      </button>
      {open && (
        <div className="one-bell-panel one-user-panel" role="menu">
          <form action={signOutMember}>
            <button type="submit" className="one-user-item" role="menuitem">Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
