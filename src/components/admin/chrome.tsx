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
    ["review", `Needs review${reviewCount ? ` (${reviewCount})` : ""}`, `/events/${id}/attendance?tab=review`],
    ["hall", "Hall of fame", `/events/${id}/hall-of-fame`],
  ] as const;
  return (
    <nav className="evtabs" aria-label="Event sections">
      {tabs.map(([key, label, href]) => <Link key={key} href={href} className={`evtab${key === active ? " evtab-on" : ""}`} aria-current={key === active ? "page" : undefined}>{label}</Link>)}
    </nav>
  );
}

/** A short confirmation after something was saved (the address carries a code, see lib/notices). "Dismiss" just reopens the page without it. */
export function FlashNotice({ text, dismissHref }: { text: string | null; dismissHref: string }) {
  if (!text) return null;
  return (
    <div className="flash" role="status">
      <span className="flash-icon" aria-hidden="true">✓</span>
      <span style={{ flex: 1 }}>{text}</span>
      <Link href={dismissHref} className="flash-x" aria-label="Dismiss">×</Link>
    </div>
  );
}
