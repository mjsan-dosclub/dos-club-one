"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// One tab row for every student Hackathons page (DC-102). Plan sits under Aha picks. My network (DC-359) is the Connect page: requests sent, requests to you, connections.
const TABS = [
  { href: "/zing", label: "Aha picks", also: ["/zing/plan"] },
  { href: "/zing/team", label: "Find your team", also: [] as string[] },
  { href: "/zing/connect", label: "My network", also: [] as string[] },
  { href: "/zing/saved", label: "Saved and alerts", also: [] as string[] },
  { href: "/zing/profile", label: "Zing profile", also: [] as string[] },
];

export function ZingHead({ title, sub, children }: { title: string; sub: ReactNode; children?: ReactNode }) {
  const path = usePathname();
  const on = (t: (typeof TABS)[number]) => (t.href === "/zing" ? path === "/zing" || path.startsWith("/zing/plan") : path === t.href || t.also.some((a) => path.startsWith(a)) || path.startsWith(`${t.href}/`));
  return (
    <>
      {title && <div className="zing-head"><h1>{title}</h1><p className="one-muted">{sub}</p></div>}
      <nav aria-label="Hackathons sections" className="zing-tabs">
        {TABS.map((t) => <Link key={t.href} href={t.href} aria-current={on(t) ? "page" : undefined}>{t.label}</Link>)}
      </nav>
      {children}
    </>
  );
}
