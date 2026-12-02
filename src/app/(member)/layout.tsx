import "@/styles/one.css";
import type { ReactNode } from "react";
import { AppHeader } from "../(sign-in)/ui";
import { db } from "@/lib/db";
import { countOpenNudges, listNudges } from "@/server/nudges";
import { requireMember } from "@/server/member-auth";
import { BellMenu } from "./bell-menu";
import { MemberNav } from "./member-nav";

// The student area (canvas 08 to 11): header, menu and the chapter bar. Menu items appear when their page exists (DC-053).
export default async function MemberLayout({ children }: { children: ReactNode }) {
  const me = await requireMember();
  const [m, items, total] = await Promise.all([
    db.member.findUnique({ where: { id: me.memberId }, include: { chapter: true } }),
    listNudges(me.memberId).catch(() => []),
    countOpenNudges(me.memberId).catch(() => 0),
  ]);
  return (
    <div className="one-shell">
      <AppHeader name={me.name} bell={<BellMenu items={items.map((n) => ({ id: n.id, title: n.title, body: n.body, href: n.href }))} total={total} />} />
      <MemberNav items={[{ href: "/home", label: "Home" }, { href: "/sessions", label: "Events" }, { href: "/certificates", label: "Certificates" }, { href: "/student", label: "Skills" }]} />
      <div className="m-chapter">
        <span className="one-badge one-badge-ok">Active</span>
        <span>{m?.chapter ? `${m.chapter.name} · Chapter valid until ${m.chapter.endsOn.toISOString().slice(0, 10)}` : "DOS Club"}</span>
        <span className="one-muted">Signed in on this device only</span>
      </div>
      <main className="one-app-main m-main">{children}</main>
    </div>
  );
}
