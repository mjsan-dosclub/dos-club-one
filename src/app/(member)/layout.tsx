import "@/styles/one.css";
import type { ReactNode } from "react";
import { AppHeader, initials } from "../(sign-in)/ui";
import { db } from "@/lib/db";
import { countOpenNudges, listNudges } from "@/server/nudges";
import { graceOf } from "@/server/student-sessions";
import { requireMember } from "@/server/member-auth";
import { fridayProgressEnabled } from "@/server/friday-progress";
import { BellMenu } from "./bell-menu";
import { MemberNav } from "./member-nav";
import { UserMenu } from "./user-menu";

const ITEMS = [
  { href: "/home", label: "Home" },
  { href: "/sessions", label: "Events" },
  { href: "/certificates", label: "Certificates" },
  { href: "/student", label: "Skills" },
  { href: "/zing", label: "Hackathons" },
  { href: "/passport", label: "Passport" },
];
const longDay = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// The student area (canvas 06 to 16): one header on every page (logo, menu, bell, student) and the chapter bar under it.
export default async function MemberLayout({ children }: { children: ReactNode }) {
  const me = await requireMember();
  const [m, items, total] = await Promise.all([
    db.member.findUnique({ where: { id: me.memberId }, include: { chapter: true } }),
    listNudges(me.memberId).catch(() => []),
    countOpenNudges(me.memberId).catch(() => 0),
  ]);
  const grace = m?.chapter ? graceOf(m.chapter) : null;
  const own = !m?.chapter || m.chapter.kind === "COMMON";
  return (
    <div className="one-shell">
      <AppHeader
        name={me.name}
        nav={<MemberNav items={[...ITEMS.slice(0, 3), ...(fridayProgressEnabled() ? [{ href: "/progress", label: "My progress" }] : []), ...ITEMS.slice(3), ...(own ? [{ href: "/billing", label: "Billing" }] : [])]} />} // Billing only for members who joined on their own (DC-162)
        bell={<BellMenu items={items.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href }))} total={total} />}
        user={<UserMenu name={me.name} initials={initials(me.name)} />}
      />
      <div className="m-chapter">
        {grace ? <span className="one-badge one-badge-warn">Grace: {grace.daysLeft} day{grace.daysLeft === 1 ? "" : "s"}</span> : <span className="one-badge one-badge-ok">Active</span>}
        <span>{m?.chapter ? `${m.chapter.name} · ${grace ? "Chapter ended" : "Chapter valid until"} ${longDay(m.chapter.endsOn)}` : "DOS Club"}</span>
        <span className="one-mono m-chapter-note">Signed in on this device only</span>
      </div>
      <main className="one-app-main m-main one-student">{children}</main>
    </div>
  );
}
