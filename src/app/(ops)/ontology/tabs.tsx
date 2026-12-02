"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  ["/ontology", "Overview"],
  ["/ontology/categories", "Categories"],
  ["/ontology/levels", "Levels"],
  ["/ontology/roles", "Roles"],
] as const;

export function OntologyTabs({ canManage }: { canManage: boolean }) {
  const p = usePathname();
  const tabs = canManage ? [...TABS, ["/ontology/manage", "Manage"] as const] : TABS;
  return (
    <nav className="m-pills" aria-label="Ontology views">
      {tabs.map(([href, label]) => (
        <Link key={href} href={href} className={p === href ? "m-pill-on" : undefined} aria-current={p === href ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
