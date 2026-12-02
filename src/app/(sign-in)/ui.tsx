import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOutMember, startSignIn } from "./sign-in/actions";

const SUPPORT = "info@descienceosclub.com"; // the help address shown on the canvas

export function Brand() {
  return (
    <div className="one-brand">
      <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={133} height={40} priority />
      <span className="one-tag">ONE</span>
    </div>
  );
}

export function OneHeader() {
  return (
    <header className="one-header">
      <Brand />
      <div className="one-header-links">
        <span className="one-muted">Need help? {SUPPORT}</span>
        <Link className="one-link" href="/sign-in">&larr; Back to sign in</Link>
      </div>
    </header>
  );
}

export function OneFooter() {
  return (
    <footer className="one-footer">
      <span>&copy; 2026 Descience Open Source Club &middot; An initiative of Touchmark Descience Pvt Ltd</span>
      <span className="one-mono">Privacy &middot; Terms &middot; Code of Conduct &middot; Request your data</span>
    </footer>
  );
}

export function OneShell({ children, header = true }: { children: ReactNode; header?: boolean }) {
  return (
    <div className="one-shell">
      {header && <OneHeader />}
      {children}
      {header && <OneFooter />}
    </div>
  );
}

const PROVIDERS = [
  { id: "google", label: "Continue with Google", logo: "/brand/providers/google.svg" },
  { id: "microsoft-entra-id", label: "Continue with Microsoft", logo: "/brand/providers/microsoft.svg" },
  { id: "github", label: "Continue with GitHub", logo: "/brand/providers/github.svg" },
] as const;

/** The three one-touch sign-in buttons. `invite` (the raw link token) rides along so the callback can claim it. */
export function ProviderButtons({ invite, pill }: { invite?: string; pill?: boolean }) {
  return (
    <form action={startSignIn} className="one-stack" style={{ gap: pill ? 10 : 12 }}>
      {invite && <input type="hidden" name="invite" value={invite} />}
      {PROVIDERS.map((p) => (
        <button key={p.id} className={`one-provider${pill ? " one-provider-pill" : ""}`} type="submit" name="provider" value={p.id}>
          <Image className="one-logo" src={p.logo} alt="" width={20} height={20} unoptimized aria-hidden="true" />
          {p.label}
        </button>
      ))}
    </form>
  );
}

export function Notice({ title, children, danger }: { title: string; children: ReactNode; danger?: boolean }) {
  return (
    <div className={`one-notice${danger ? " one-notice-danger" : ""}`} role={danger ? "alert" : "note"}>
      <div className="one-notice-icon" aria-hidden="true">{danger ? "!" : "i"}</div>
      <div>
        <b>{title}</b>
        <span>{children}</span>
      </div>
    </div>
  );
}

export const supportMail = `mailto:${SUPPORT}`;
export const OSF_URL = "https://osf.descienceosclub.com";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Header for signed-in screens (canvas 07/08): the DOS Club One mark, who is signed in, and Sign out. The module nav arrives with the modules (M3+). */
export function BellIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 1 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" />
      <path d="M10 19a2 2 0 0 0 4 0" />
    </svg>
  );
}

/** Student header: logo, One tag, notification bell (count of open suggestions) and the signed-in student. */
export function AppHeader({ name, unread = 0 }: { name: string; unread?: number }) {
  return (
    <header className="one-app-header">
      <Link href="/home" className="one-brand" style={{ textDecoration: "none" }}>
        <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={100} height={30} priority />
        <span className="one-tag">ONE</span>
      </Link>
      <div className="one-app-user">
        <Link href="/home#nudges" className="one-bell" aria-label={unread > 0 ? `Notifications, ${unread} new` : "Notifications"}>
          <BellIcon />
          {unread > 0 && <span className="one-bell-count">{unread}</span>}
        </Link>
        <div className="one-app-who">
          <div>{name}</div>
          <div className="one-mono one-muted">Student</div>
        </div>
        <span className="one-avatar" aria-hidden="true">{initials(name)}</span>
        <form action={signOutMember}>
          <button className="one-btn one-btn-ghost" type="submit">Sign out</button>
        </form>
      </div>
    </header>
  );
}
