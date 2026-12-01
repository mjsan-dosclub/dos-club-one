"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/components/api";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
// Canvas 20 also lists Overview, Students, Sessions and Reports; they are added here when those pages exist (no dead links).
const NAV = [{ label: "Seats", href: "/college/seats" }];

export function CollegeHeader({ name }: { name: string }) {
  const path = usePathname();
  const router = useRouter();
  async function signOut() {
    await api("/api/auth/logout", { body: {} });
    router.replace("/college/sign-in");
    router.refresh();
  }
  return (
    <header className="one-app-header">
      <div className="one-app-brand">
        <span className="one-app-mark" aria-hidden="true">DOS</span>
        <span>DOS Club <span className="one-grad-text">One</span></span>
      </div>
      <nav className="ops-modules" aria-label="College">
        {NAV.map((n) => <Link key={n.href} href={n.href} className={`ops-module${path.startsWith(n.href) ? " ops-module-active" : ""}`} aria-current={path.startsWith(n.href) ? "page" : undefined}>{n.label}</Link>)}
      </nav>
      <div className="one-app-user">
        <div className="one-app-who"><div>{name}</div><div className="one-mono one-muted">College admin</div></div>
        <span className="one-avatar" aria-hidden="true">{initials(name)}</span>
        <button className="one-btn one-btn-ghost" type="button" onClick={signOut}>Sign out</button>
      </div>
    </header>
  );
}
