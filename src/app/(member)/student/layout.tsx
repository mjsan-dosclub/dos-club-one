import type { ReactNode } from "react";
import { SkillsSidebar } from "./student-nav";

// My skills area: a side menu plus the page, inside the One shell. The pages are restyled to the One look by .m-skills in one.css.
export default function SkillsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="m-skills m-split">
      <SkillsSidebar />
      <div className="m-skills-body">{children}</div>
    </div>
  );
}
