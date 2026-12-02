import type { ReactNode } from "react";
import { SkillsHead } from "./student-nav";

// Skills area (canvas 44 to 47): title, pill menu, then the page. Old building blocks are restyled to the One look by .m-skills in one.css.
export default function SkillsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="m-skills">
      <SkillsHead />
      <div className="m-skills-body">{children}</div>
    </div>
  );
}
