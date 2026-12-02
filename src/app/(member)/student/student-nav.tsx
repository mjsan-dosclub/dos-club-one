"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Side menu of the My skills area, in the One style (same look as the Super Admin side menu). On a narrow screen it becomes a row above the page.
const TABS = [
  { href: "/student", label: "My record" },
  { href: "/student/profile", label: "My profile" },
  { href: "/student/career-plan", label: "Career plan" },
  { href: "/student/internships", label: "Internships" },
];

export function SkillsSidebar() {
  const p = usePathname();
  return (
    <aside className="m-side" aria-label="My skills">
      <div className="ops-group">My skills</div>
      {TABS.map((t) => (
        <Link key={t.href} href={t.href} className={`ops-item${p === t.href ? " ops-item-active" : ""}`} aria-current={p === t.href ? "page" : undefined}>{t.label}</Link>
      ))}
    </aside>
  );
}

/** Pages still place this at the top; the menu now lives in the side bar, so it draws nothing. */
export function StudentNav(props: { name?: string }) {
  void props;
  return null;
}
