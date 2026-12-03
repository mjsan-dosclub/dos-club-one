"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Card = { type: string; label: string; total: number; inUse: number };
const LINKS = "/masters/degree-links";

// Overview cards with counts; the open master is outlined. On the degree links page the same masters show as a plain row of tabs (boards 82, 83).
export function MasterNav({ overview }: { overview: Card[] }) {
  const p = usePathname();
  if (p === LINKS) {
    return (
      <nav className="ms-tabs" aria-label="Master tables">
        {overview.map((o) => <Link key={o.type} href={`/masters/${o.type}`}>{o.label}</Link>)}
        <Link href={LINKS} className="ms-tab-on" aria-current="page">Degree and department links</Link>
      </nav>
    );
  }
  return (
    <>
      <nav className="ms-cards" aria-label="Master tables">
        {overview.map((o) => (
          <Link key={o.type} href={`/masters/${o.type}`} className={`ms-card${p === `/masters/${o.type}` ? " ms-card-on" : ""}`} aria-current={p === `/masters/${o.type}` ? "page" : undefined}>
            <span className="ms-card-name">{o.label}</span><b>{o.total}</b><span className="ms-card-sub">{o.inUse} in use</span>
          </Link>))}
      </nav>
      <div className="ms-linkcard">
        <div><b>Degree and department links</b><p>Choose which departments each degree offers. A degree with none chosen offers every department.</p></div>
        <Link className="one-btn one-btn-ghost" href={LINKS}>Open links</Link>
      </div>
    </>
  );
}
