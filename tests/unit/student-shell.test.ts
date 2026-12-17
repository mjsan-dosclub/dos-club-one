import { describe, expect, it, vi } from "vitest";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/(sign-in)/sign-in/actions", () => ({ signOutMember: vi.fn(), startSignIn: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/student/profile" }));

describe("student shell (DC-078)", () => {
  it("SHL01 header shows the DOS Club ONE logo (DC-362), with the bell slot; the bell shows the count of new notifications and caps it at 9+", async () => {
    vi.doMock("@/app/(member)/home/nudge-actions", () => ({ clearAllNudgesAction: vi.fn(), dismissNudgeAction: vi.fn() }));
    const { AppHeader } = await import("@/app/(sign-in)/ui");
    const { BellMenu } = await import("@/app/(member)/bell-menu");
    const html = renderToStaticMarkup(h(AppHeader, { name: "Asha Test", bell: h(BellMenu, { items: [], total: 3 }) }));
    expect(html).toContain('alt="DOS Club ONE"');
    expect(html).toContain("dos-club-one-light.png");
    expect(html).not.toContain("one-tag"); // the lockup already says ONE
    expect(html).toContain('aria-label="Notifications, 3 new"');
    expect(renderToStaticMarkup(h(BellMenu, { items: [], total: 0 }))).not.toContain("one-bell-count");
    expect(renderToStaticMarkup(h(BellMenu, { items: [], total: 12 }))).toContain("9+");
  });
  it("SHL02 the Skills head shows the title and the four pills, and marks the open one", async () => {
    const { SkillsHead } = await import("@/app/(member)/student/student-nav");
    const html = renderToStaticMarkup(h(SkillsHead));
    expect(html).toContain("<h1>Skills</h1>");
    for (const l of ["My record", "My profile", "Career plan", "Internships"]) expect(html).toContain(l);
    expect(html.match(/aria-current="page"/g)?.length).toBe(1);
    expect(html).toMatch(/m-pill-on[^>]*aria-current="page"[^>]*>My profile/);
    expect(html).toContain("Everything here feeds your readiness");
  });
});
