import Link from "next/link";
import { NOTIF_MODULES, NOTIF_TYPES, notifQuerySchema } from "@/lib/validation/notification";
import { counts, getSettings, listNotifications } from "@/server/admin-notifications";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../events/ui";
import { InboxList, ReadButtons } from "./inbox-list";
import { SettingsCard } from "./settings-card";

export const metadata = { title: { absolute: "Notifications · DOS Club One" } };

// Notifications (canvas 77): Super Admin only. Tabs and filters run on the server over the whole set; the list loads 20 at a time (DC-107).
export default async function InboxPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const raw = await searchParams;
  const parsed = notifQuerySchema.safeParse({ tab: raw.tab, module: raw.module, type: raw.type, date: raw.date });
  const q = parsed.success ? parsed.data : notifQuerySchema.parse({});
  const [first, n, settings, hasAny] = await Promise.all([listNotifications(me, q), counts(me), getSettings(me), listNotifications(me, {}, { size: 1 })]);
  const filtered = !!(q.module || q.type || q.date);
  const href = (o: Record<string, string | undefined>) => `/inbox?${new URLSearchParams(Object.entries<string | undefined>({ tab: q.tab === "all" ? undefined : q.tab, module: q.module, type: q.type, date: q.date, ...o }).filter((e): e is [string, string] => !!e[1])).toString()}`;
  return (
    <>
      <PageHead title="Notifications" sub="Everything that needs a Super Admin, across Events, Hackathons and Platform."><ReadButtons /></PageHead>
      <nav className="m-pills hk-pills" style={{ marginBottom: 14 }} aria-label="Notification tabs">
        <Link href={href({ tab: undefined })} className={q.tab === "all" ? "m-pill-on" : undefined}>All</Link>
        <Link href={href({ tab: "unread" })} className={q.tab === "unread" ? "m-pill-on" : undefined}>Unread · {n.unread}</Link>
        <Link href={href({ tab: "action" })} className={q.tab === "action" ? "m-pill-on" : undefined}>Needs action · {n.action}</Link>
      </nav>
      <form method="get" action="/inbox" className="one-card inbox-filters" aria-label="Filters">
        {q.tab !== "all" && <input type="hidden" name="tab" value={q.tab} />}
        <label>Module <select name="module" className="one-input" defaultValue={q.module ?? ""}><option value="">All modules</option>{Object.entries(NOTIF_MODULES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Type <select name="type" className="one-input" defaultValue={q.type ?? ""}><option value="">All types</option>{Object.entries(NOTIF_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</select></label>
        <label>Date <select name="date" className="one-input" defaultValue={q.date ?? ""}><option value="">Any time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select></label>
        <button className="one-btn" type="submit">Apply</button>
        {filtered && <Link className="one-btn one-btn-ghost" href={href({ module: undefined, type: undefined, date: undefined })}>Clear filters</Link>}
      </form>
      <div className="zing-two inbox-two">
        <div>
          {first.total === 0 ? (
            <section className="one-card">{filtered || q.tab !== "all" || hasAny.total > 0 ? (<><h3>No notifications match</h3><p>Try removing a filter.</p><Link className="one-btn" href="/inbox">Clear filters</Link></>) : (<><h3>Nothing needs you</h3><p>All caught up. New notifications appear here and on the bell at once.</p></>)}</section>
          ) : (
            <InboxList key={JSON.stringify(q)} initial={first.items} total={first.total} next={first.next} query={{ tab: q.tab, module: q.module, type: q.type, date: q.date }} />
          )}
        </div>
        <div>
          <SettingsCard retentionDays={settings.retentionDays} pushEnabled={settings.pushEnabled} publicKey={process.env.VAPID_PUBLIC_KEY ?? ""} hasBrowser={settings.hasBrowser} />
          <section className="one-card"><h3 style={{ marginTop: 0 }}>How it works</h3><ul className="zing-why"><li>✓ Opening an item marks it as read.</li><li>✓ Needs action stays until the task itself is done, for example the report is reviewed.</li><li>✓ The bell shows the latest five. Show all opens this page, 20 at a time with Load 20 more.</li><li>✓ Only Super Admins see this page. College admins and students never do.</li><li>✓ Delete removes one item for good after a confirm dialog. Delete all read keeps unread and Needs action items.</li><li>✓ Every delete is written to the Audit log.</li></ul></section>
        </div>
      </div>
    </>
  );
}
