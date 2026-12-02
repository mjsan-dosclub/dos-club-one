import Link from "next/link";

/** Breadcrumb as on the OSF admin pages: "Past events / Attendees". */
export function Breadcrumb({ items }: { items: [string, string?][] }) {
  return (
    <nav className="bc" aria-label="Breadcrumb">
      {items.map(([label, href], i) => (
        <span key={label}>{i > 0 && <span className="bc-sep"> / </span>}{href ? <Link href={href}>{label}</Link> : <span aria-current="page">{label}</span>}</span>
      ))}
    </nav>
  );
}

/** The four tabs every event has (DC-047). */
export function EventTabs({ id, active, reviewCount = 0 }: { id: number | string; active: "attendees" | "attendance" | "review" | "hall"; reviewCount?: number }) {
  const tabs = [
    ["attendees", "Attendees", `/events/${id}/roster`],
    ["attendance", "Meeting attendance", `/events/${id}/attendance`],
    ["review", `Needs review${reviewCount ? ` (${reviewCount})` : ""}`, `/events/${id}/review`],
    ["hall", "Hall of fame", `/events/${id}/hall-of-fame`],
  ] as const;
  return (
    <nav className="evtabs" aria-label="Event sections">
      {tabs.map(([key, label, href]) => <Link key={key} href={href} className={`evtab${key === active ? " evtab-on" : ""}`} aria-current={key === active ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}
