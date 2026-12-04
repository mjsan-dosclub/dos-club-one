import "@/styles/one.css";
import type { ReactNode } from "react";
import { requireCollegeAdmin } from "@/server/page-auth";
import { ChapterBanner } from "./chapter-banner";
import { CollegeHeader } from "./college-header";

export default async function CollegeLayout({ children }: { children: ReactNode }) {
  const me = await requireCollegeAdmin();
  return (
    <div className="one-shell">
      <CollegeHeader name={me.name} />
      <main className="one-app-main">
        <ChapterBanner admin={me} />
        {children}
      </main>
    </div>
  );
}
