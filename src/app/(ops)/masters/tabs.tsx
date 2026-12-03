"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MasterTabs({ tabs }: { tabs: [string, string][] }) {
  const p = usePathname();
  return (
    <nav className="m-pills" aria-label="Master tables">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} className={p === href ? "m-pill-on" : undefined} aria-current={p === href ? "page" : undefined}>{label}</Link>
      ))}
    </nav>
  );
}
