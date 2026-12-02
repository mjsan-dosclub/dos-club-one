"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutMember } from "../../(sign-in)/sign-in/actions";

export function StudentNav({ name }: { name: string }) {
  const p = usePathname();
  return (
    <nav className="tabs glass" style={{ padding: "0.4rem", borderRadius: "var(--r-pill)", alignItems: "center", flexWrap: "wrap" }} aria-label="Student">
      <Link href="/student" className="tab" aria-current={p === "/student" ? "page" : undefined}>My record</Link>
      <Link href="/student/profile" className="tab" aria-current={p === "/student/profile" ? "page" : undefined}>My profile</Link>
      <Link href="/student/career-plan" className="tab" aria-current={p === "/student/career-plan" ? "page" : undefined}>Career plan</Link>
      <Link href="/student/internships" className="tab" aria-current={p === "/student/internships" ? "page" : undefined}>Internships</Link>
      <Link href="/home" className="tab">Friday sessions</Link>
      <span className="hint" style={{ marginLeft: "auto", padding: "0 0.5rem" }}>{name}</span>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => { void signOutMember(); }}
      >
        Sign out
      </button>
    </nav>
  );
}
