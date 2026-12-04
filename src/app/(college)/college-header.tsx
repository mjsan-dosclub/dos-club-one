"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { api } from "@/components/api";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
// Canvas 20 lists the tabs; the sixth, Subscription (DC-160, board 96), is added with its page.
const NAV = [{ label: "Overview", href: "/college" }, { label: "Students", href: "/college/students" }, { label: "Seats", href: "/college/seats" }, { label: "Sessions", href: "/college/sessions" }, { label: "Reports", href: "/college/reports" }, { label: "Subscription", href: "/college/subscription" }];

export function CollegeHeader({ name }: { name: string }) {
  const path = usePathname();
  const router = useRouter();
  const active = (href: string) => (href === "/college" ? path === "/college" : path.startsWith(href)); // Overview is the exact path; the others own their sub-pages
  async function signOut() {
    await api("/api/auth/logout", { body: {} });
    router.replace("/college/sign-in");
    router.refresh();
  }
  return (
    <header className="one-app-header college-header">
      <div className="one-brand">
        <Image src="/brand/dos-club-logo.png" alt="Descience Open Source Club" width={100} height={30} priority />
        <span className="one-tag">ONE</span>
      </div>
      <nav className="ops-modules" aria-label="College">
        {NAV.map((n) => <Link key={n.href} href={n.href} className={`ops-module${active(n.href) ? " ops-module-active" : ""}`} aria-current={active(n.href) ? "page" : undefined}>{n.label}</Link>)}
      </nav>
      <div className="one-app-user">
        <div className="one-app-who"><div>{name}</div><div className="one-mono one-muted">College admin</div></div>
        <span className="one-avatar" aria-hidden="true">{initials(name)}</span>
        <button className="one-btn one-btn-ghost" type="button" onClick={signOut}>Sign out</button>
      </div>
    </header>
  );
}
