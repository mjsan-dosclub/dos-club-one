"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MemberNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav className="m-nav" aria-label="Student menu">
      {items.map((i) => (
        <Link key={i.href} href={i.href} className={path === i.href || path.startsWith(`${i.href}/`) ? "m-nav-on" : undefined} aria-current={path === i.href ? "page" : undefined}>{i.label}</Link>
      ))}
    </nav>
  );
}
