"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; soon?: boolean };

/** Main menu of the student area, in the header (canvas 06 to 16). Items whose page is not built yet are shown but not linked. */
export function MemberNav({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="m-nav" aria-label="Student menu">
      {items.map((i) =>
        i.soon ? (
          <span key={i.label} className="m-nav-soon" aria-disabled="true" title="Coming soon">{i.label}</span>
        ) : (
          <Link key={i.href} href={i.href} className={path === i.href || path.startsWith(`${i.href}/`) ? "m-nav-on" : undefined} aria-current={path === i.href ? "page" : undefined}>{i.label}</Link>
        ),
      )}
    </nav>
  );
}
