import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SIGN_IN_PATHS } from "@/server/identity/callback";
import { yearOptionsFor } from "@/lib/validation/member";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { OneShell } from "../../ui";
import { FirstTimeForm } from "./first-time-form";

export const metadata = { title: { absolute: "First-time registration · DOS Club One" } };

export default async function FirstTimePage() {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect(SIGN_IN_PATHS.home);
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { name: true, email: true, college: true, registeredAt: true, chapter: { select: { name: true, kind: true } } } });
  if (!m || m.registeredAt) redirect(SIGN_IN_PATHS.home);
  return (
    <OneShell>
      <div className="one-center" style={{ alignItems: "flex-start" }}>
        <div className="one-card one-card-narrow" style={{ padding: 30 }}>
          <div className="one-eyebrow">First-time registration &middot; one time only</div>
          <div className="one-title">Tell us about yourself</div>
          <div className="one-sub" style={{ marginBottom: 18 }}>We need this once. It appears on your certificates, so check the spelling.</div>
          <FirstTimeForm defaults={{ fullName: m.name, college: (m.chapter?.kind === "COLLEGE" ? m.chapter.name : m.college) ?? "", email: m.email }} years={yearOptionsFor(m.chapter?.kind)} />
        </div>
      </div>
    </OneShell>
  );
}
