import "@/styles/one.css";
import type { ReactNode } from "react";
import { requireCollegeAdmin } from "@/server/page-auth";
import { CollegeHeader } from "./college-header";

export default async function CollegeLayout({ children }: { children: ReactNode }) {
  const me = await requireCollegeAdmin();
  return (
    <div className="one-shell">
      <CollegeHeader name={me.name} />
      <main className="one-app-main">{children}</main>
    </div>
  );
}
