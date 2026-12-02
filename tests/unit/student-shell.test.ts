import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(sign-in)/sign-in/actions", () => ({ signOutMember: vi.fn(), startSignIn: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/student/profile" }));

describe("student shell (DC-078)", () => {
  it("SHL01 header shows the logo, the One tag and a bell with the count of new suggestions", async () => {
    const { AppHeader } = await import("@/app/(sign-in)/ui");
    const html = renderToStaticMarkup(h(AppHeader, { name: "Asha Test", unread: 3 }));
    expect(html).toContain("Descience Open Source Club");
    expect(html).toContain("ONE");
    expect(html).toContain('aria-label="Notifications, 3 new"');
    expect(renderToStaticMarkup(h(AppHeader, { name: "Asha Test" }))).not.toContain("one-bell-count");
  });
  it("SHL02 the My skills side menu lists the four pages and marks the open one", async () => {
    const { SkillsSidebar } = await import("@/app/(member)/student/student-nav");
    const html = renderToStaticMarkup(h(SkillsSidebar));
    for (const l of ["My record", "My profile", "Career plan", "Internships"]) expect(html).toContain(l);
    expect(html.match(/aria-current="page"/g)?.length).toBe(1);
    expect(html).toMatch(/ops-item-active[^>]*aria-current="page"[^>]*>My profile/);
  });
});
