import { joinedYearOfStudy } from "@/server/joining";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SIGN_IN_PATHS } from "@/server/identity/callback";
import { profileComplete, yearOptionsFor } from "@/lib/validation/member";
import { MEMBER_SESSION_COOKIE, resolveMemberSession } from "@/server/identity/session";
import { OneShell } from "../../ui";
import { FirstTimeForm } from "./first-time-form";

export const metadata = { title: { absolute: "First-time registration · DOS Club One" } };

export default async function FirstTimePage() {
  const me = await resolveMemberSession((await cookies()).get(MEMBER_SESSION_COOKIE)?.value);
  if (!me) redirect(SIGN_IN_PATHS.home);
  const m = await db.member.findUnique({ where: { id: me.memberId }, select: { name: true, mobile: true, yearOfStudy: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true, email: true, college: true, registeredAt: true, chapter: { select: { name: true, kind: true } } } });
  if (!m || profileComplete(m)) redirect(SIGN_IN_PATHS.home);
  const yearsOnly = !!m.registeredAt; // registered earlier, only the two years are missing
  const [degrees, departments] = await Promise.all([
    db.degree.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.department.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const links: Record<string, string[]> = {};
  for (const l of await db.degreeDepartment.findMany()) (links[l.degreeId] ??= []).push(l.departmentId);
  return (
    <OneShell>
      <div className="one-center" style={{ alignItems: "flex-start" }}>
        <div className="one-card one-card-narrow" style={{ padding: 30 }}>
          <div className="one-eyebrow">{yearsOnly ? "Complete your profile" : "First-time registration \u00b7 one time only"}</div>
          <div className="one-title">{yearsOnly ? "A few more details" : "Tell us about yourself"}</div>
          <div className="one-sub" style={{ marginBottom: 18 }}>{yearsOnly ? "You need these before you can use DOS Club One." : "We need this once. It appears on your certificates, so check the spelling."}</div>
          <FirstTimeForm defaults={{ fullName: m.name, college: (m.chapter?.name ?? m.college) ?? "", email: m.email, mobile: m.mobile ?? "", courseStartYear: m.courseStartYear, passOutYear: m.passOutYear, degreeId: m.degreeId ?? "", departmentId: m.departmentId ?? "" }} years={yearOptionsFor(m.chapter?.kind)} yearsOnly={yearsOnly} collegeLocked={!!m.chapter} lockedPassOutYear={m.passOutYear} lockedYearOfStudy={!m.registeredAt ? (m.yearOfStudy ?? (await joinedYearOfStudy(me.memberId))) : null} degrees={degrees} departments={departments} links={links} />
        </div>
      </div>
    </OneShell>
  );
}
