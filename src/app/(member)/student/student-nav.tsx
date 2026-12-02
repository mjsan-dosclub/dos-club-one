"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// The Skills page head and pill menu (canvas 44 to 47): My record, My profile, Career plan, Internships.
const TABS = [
  { href: "/student", label: "My record", sub: "Your skills, mapped to real roles. Keep them current to see your readiness." },
  { href: "/student/profile", label: "My profile", sub: "Everything here feeds your readiness and the roles we suggest." },
  { href: "/student/career-plan", label: "Career plan", sub: "Pick a target role. We show what to learn next." },
  { href: "/student/internships", label: "Internships", sub: "Your internship program with DOS Club." },
];

export function SkillsHead() {
  const p = usePathname();
  const on = TABS.find((t) => t.href === p) ?? TABS[0]!;
  return (
    <>
      <h1>Skills</h1>
      <p className="one-muted" style={{ margin: "6px 0 18px" }}>{on.sub}</p>
      <nav className="m-pills" aria-label="Skills">
        {TABS.map((t) => (
          <Link key={t.href} href={t.href} className={p === t.href ? "m-pill-on" : undefined} aria-current={p === t.href ? "page" : undefined}>{t.label}</Link>
        ))}
      </nav>
    </>
  );
}
