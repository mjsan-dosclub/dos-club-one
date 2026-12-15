import "server-only";
import { db } from "@/lib/db";
import { joinedYearOfStudy } from "@/server/joining";
import { registerMember } from "@/server/identity/register";
import { profileComplete, yearOptionsFor } from "@/lib/validation/member";

export type RegistrationForm =
  | { state: "complete" }
  | { state: "website" }
  | {
      state: "form";
      fullName: string;
      college: string;
      collegeLocked: boolean;
      email: string;
      mobile: string;
      years: string[];
      lockedYearOfStudy: string | null;
      courseStartYear: number | null;
      passOutYear: number | null;
      lockedPassOutYear: number | null;
      degrees: { id: string; name: string }[];
      departments: { id: string; name: string }[];
      links: Record<string, string[]>;
    };

/** Board M03 (First-time registration) for the phone, DC-306: the same fields, locks and lists as the web page, from the same sources. */
export async function mobileRegistrationForm(memberId: string): Promise<RegistrationForm> {
  const m = await db.member.findUnique({
    where: { id: memberId },
    select: { name: true, mobile: true, yearOfStudy: true, courseStartYear: true, passOutYear: true, degreeId: true, departmentId: true, email: true, college: true, registeredAt: true, chapter: { select: { name: true, kind: true } } },
  });
  if (!m || profileComplete(m)) return { state: "complete" };
  if (m.registeredAt) return { state: "website" }; // registered earlier, only the two years are missing: finished on the website (OQ-330)
  const [degrees, departments, linkRows, joined] = await Promise.all([
    db.degree.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.department.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.degreeDepartment.findMany(),
    m.yearOfStudy ? Promise.resolve(m.yearOfStudy) : joinedYearOfStudy(memberId),
  ]);
  const links: Record<string, string[]> = {};
  for (const l of linkRows) (links[l.degreeId] ??= []).push(l.departmentId);
  return {
    state: "form",
    fullName: m.name,
    college: (m.chapter?.name ?? m.college) ?? "",
    collegeLocked: !!m.chapter,
    email: m.email,
    mobile: m.mobile ?? "",
    years: [...yearOptionsFor(m.chapter?.kind)],
    lockedYearOfStudy: joined ?? null,
    courseStartYear: m.courseStartYear,
    passOutYear: m.passOutYear,
    lockedPassOutYear: m.passOutYear,
    degrees,
    departments,
    links,
  };
}

/** Saves the registration with the web's own code, so the rules, the audit and the DOS Club email are the same. */
export async function submitMobileRegistration(memberId: string, body: unknown) {
  return registerMember(memberId, body);
}
