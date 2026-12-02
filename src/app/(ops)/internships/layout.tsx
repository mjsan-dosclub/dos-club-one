import type { ReactNode } from "react";

// Skills module pages share the One look (see .m-skills in one.css).
export default function SkillsAdminLayout({ children }: { children: ReactNode }) {
  return <div className="m-skills">{children}</div>;
}
