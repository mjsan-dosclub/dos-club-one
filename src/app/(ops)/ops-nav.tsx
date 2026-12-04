"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toggleFavouriteAction } from "./favourite-actions";
import { menuEntries, moduleFor, MODULES } from "./menu";

/** Top bar of modules; the active one follows the address. Modules that are not built yet show as "soon". */
export function OpsModules() {
  const active = moduleFor(usePathname());
  return (
    <nav className="ops-modules" aria-label="Modules">
      {MODULES.map((m) =>
        m.soon ? (
          <span key={m.id} className="ops-module ops-module-soon" aria-disabled="true" title="Coming soon">{m.label}</span>
        ) : (
          <Link key={m.id} href={m.home} className={`ops-module${m.id === active.id ? " ops-module-active" : ""}`}>{m.label}</Link>
        ),
      )}
    </nav>
  );
}

/** "Search or jump to..." (Ctrl K): finds any menu entry from the one registry and goes there. */
export function OpsSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const entries = MODULES.filter((m) => !m.soon).flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => ({ ...i, where: `${m.label} · ${g.title}` }))));
  const hits = entries.filter((e) => `${e.label} ${e.where}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8);
  const show = () => { setQ(""); setAt(0); setOpen(true); };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show(); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const go = (href: string) => { setOpen(false); router.push(href); };
  return (
    <>
      <button type="button" className="ops-search" onClick={show} aria-label="Search or jump to">
        <span>Search or jump to...</span><span className="one-mono">Ctrl K</span>
      </button>
      {open && (
        <div className="ops-pal-back" onClick={() => setOpen(false)}>
          <div className="ops-pal" role="dialog" aria-label="Search or jump to" onClick={(e) => e.stopPropagation()}>
            <input
              ref={input} className="input" placeholder="Search or jump to..." value={q} aria-label="Search the menu"
              onChange={(e) => { setQ(e.target.value); setAt(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)); }
                if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
                if (e.key === "Enter" && hits[at]) go(hits[at]!.href);
              }}
            />
            <ul>
              {hits.map((h, i) => (
                <li key={h.href}><button type="button" className={`ops-pal-item${i === at ? " ops-pal-on" : ""}`} onMouseEnter={() => setAt(i)} onClick={() => go(h.href)}><span>{h.label}</span><span className="one-muted">{h.where}</span></button></li>
              ))}
              {hits.length === 0 && <li className="ops-empty">Nothing matches “{q}”.</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

/** Sidebar with the active module's menu only, a star beside each entry, and the admin's pinned entries under "Favourites" (any module). */
export function OpsSidebar({ badges = {}, favourites = [] }: { badges?: Record<string, number>; favourites?: string[] }) {
  const path = usePathname();
  const [pinned, setPinned] = useState<string[]>(favourites);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const groups = moduleFor(path).groups;
  const all = groups.flatMap((g) => g.items.map((i) => i.href));
  // The longest matching item is the active one, so "Upcoming" (/events) is not lit on /events/past.
  const best = all.filter((h) => path === h || path.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  const label = new Map(menuEntries().map((e) => [e.href, e.label]));
  function toggle(href: string) {
    const was = pinned.includes(href);
    setError("");
    setPinned((p) => (was ? p.filter((h) => h !== href) : [...p, href]));
    start(async () => {
      const r = await toggleFavouriteAction(href);
      if (r.error) { setPinned((p) => (was ? [...p, href] : p.filter((h) => h !== href))); setError(r.error); }
    });
  }
  return (
    <aside className="ops-aside" aria-label="Menu">
      {groups.map((g) => (
        <div key={g.title}>
          <div className="ops-group">{g.title}</div>
          {g.items.map((i) => {
            const active = i.href === best;
            const on = pinned.includes(i.href);
            return (
              <div key={i.href} className="ops-nrow">
                <Link href={i.href} className={`ops-item${active ? " ops-item-active" : ""}`} aria-current={active ? "page" : undefined}>
                  {i.label}
                  {(badges[i.href] ?? 0) > 0 && <span className="one-badge" style={{ marginLeft: 8 }} aria-label={`${badges[i.href]} new`}>{badges[i.href]}</span>}
                </Link>
                <button type="button" className={`ops-fav${on ? " ops-fav-on" : ""}`} aria-pressed={on} aria-label={`${on ? "Remove" : "Add"} ${i.label} ${on ? "from" : "to"} favourites`} title={on ? "Remove from favourites" : "Add to favourites"} onClick={() => toggle(i.href)}>{on ? "★" : "☆"}</button>
              </div>
            );
          })}
        </div>
      ))}
      <div className="ops-favs">
        <div className="ops-favs-h">★ Favourites</div>
        {pinned.length === 0 && <div className="ops-favs-empty">Star a menu entry to pin it here.</div>}
        {pinned.filter((h) => label.has(h)).map((h) => <Link key={h} href={h} className="ops-favs-item">{label.get(h)}</Link>)}
        {error && <div role="alert" className="one-error">{error}</div>}
      </div>
    </aside>
  );
}
