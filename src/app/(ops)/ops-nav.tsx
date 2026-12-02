"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { moduleFor, MODULES } from "./menu";

/** Top bar of modules; the active one follows the address. */
export function OpsModules() {
  const active = moduleFor(usePathname());
  return (
    <nav className="ops-modules" aria-label="Modules">
      {MODULES.map((m) => (
        <Link key={m.id} href={m.home} className={`ops-module${m.id === active.id ? " ops-module-active" : ""}`}>{m.label}</Link>
      ))}
    </nav>
  );
}

/** Sidebar with the active module's menu only. */
export function OpsSidebar({ badges = {} }: { badges?: Record<string, number> }) {
  const path = usePathname();
  const groups = moduleFor(path).groups;
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  // The longest matching item is the active one, so "Upcoming" (/events) is not lit on /events/past.
  const best = all.filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  return (
    <aside className="ops-aside" aria-label="Menu">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="ops-group">{g.title}</div>
          {g.items.map((i) => {
            const active = i.href === best;
            return (
              <Link key={i.href} href={i.href} className={`ops-item${active ? " ops-item-active" : ""}`} aria-current={active ? "page" : undefined}>
                {i.label}
                {(badges[i.href] ?? 0) > 0 && <span className="one-badge" style={{ marginLeft: 8 }} aria-label={`${badges[i.href]} new`}>{badges[i.href]}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </aside>
  );
}
