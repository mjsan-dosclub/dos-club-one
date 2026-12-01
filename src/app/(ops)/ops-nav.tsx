"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MenuGroup } from "./menu";

export function OpsSidebar({ groups }: { groups: MenuGroup[] }) {
  const path = usePathname();
  return (
    <aside className="ops-aside" aria-label="Menu">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="ops-group">{g.title}</div>
          {g.items.map((i) => {
            const active = path === i.href || path.startsWith(`${i.href}/`);
            return (
              <Link key={i.href} href={i.href} className={`ops-item${active ? " ops-item-active" : ""}`} aria-current={active ? "page" : undefined}>
                {i.label}
              </Link>
            );
          })}
        </div>
      ))}
    </aside>
  );
}
