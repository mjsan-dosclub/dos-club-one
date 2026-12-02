import "@/styles/one.css";
import type { ReactNode } from "react";
import { AppHeader } from "../(sign-in)/ui";
import { db } from "@/lib/db";
import { requireMember } from "@/server/member-auth";
import { MemberNav } from "./member-nav";

// The student area (canvas 08 to 11): header, menu and the chapter bar. Menu items appear when their page exists (DC-053).
export default async function MemberLayout({ children }: { children: ReactNode }) {
  const me = await requireMember();
  const [m, unread] = await Promise.all([
    db.member.findUnique({ where: { id: me.memberId }, include: { chapter: true } }),
    db.nudge.count({ where: { memberId: me.memberId, dismissedAt: null, kind: { not: "TARGET_ROLE" } } }),
  ]);
  return (
    <div className="one-shell">
      <AppHeader name={me.name} unread={Math.min(unread, 5)} />
      <MemberNav items={[{ href: "/home", label: "Home" }, { href: "/sessions", label: "Events" }, { href: "/certificates", label: "Certificates" }, { href: "/student", label: "My skills" }]} />
      <div className="m-chapter">
        <span className="one-badge one-badge-ok">Active</span>
        <span>{m?.chapter ? `${m.chapter.name} · Chapter valid until ${m.chapter.endsOn.toISOString().slice(0, 10)}` : "DOS Club"}</span>
        <span className="one-muted">Signed in on this device only</span>
      </div>
      <main className="one-app-main m-main">{children}</main>
    </div>
  );
}
