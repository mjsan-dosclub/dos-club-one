import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { MODULES, moduleFor } from "../../src/app/(ops)/menu";

// A page is real when it lives in (ops), or in (app), whose layout puts a Super Admin in the same shell (DC-214).
const hasPage = (href: string) => ["(ops)", "(app)"].some((g) => existsSync(path.join(process.cwd(), "src/app", g, href, "page.tsx")));

describe("Super Admin menu", () => {
  it("MENU1 every menu entry opens a real page inside the Super Admin shell (no dead links)", () => {
    const dead = MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.href))).filter((h) => !hasPage(h));
    expect(dead).toEqual([]);
  });
  it("MENU2 the Skills module lists Ontology, Internships and Insights; Masters sits under Platform; each path selects its module", () => {
    const skills = MODULES.find((m) => m.id === "skills")!;
    expect(skills.groups.flatMap((g) => g.items.map((i) => i.label))).toEqual(["Skills ontology", "Announcements", "Internships", "Insights"]);
    expect(MODULES.find((m) => m.id === "platform")!.groups.flatMap((g) => g.items.map((i) => i.href))).toContain("/masters");
    expect(moduleFor("/ontology/roles").id).toBe("skills");
    expect(moduleFor("/internships/abc").id).toBe("skills");
    expect(moduleFor("/insights").id).toBe("skills");
    expect(moduleFor("/announcements").id).toBe("skills");
    expect(moduleFor("/masters/degrees").id).toBe("platform");
    expect(MODULES.map((m) => m.id)).toEqual(["events", "skills", "hackathons", "platform"]);
  });
  it("MENU3 Hackathons is a live module with Overview, Hackathons, Member library, Interests and Reports (canvas 60 to 63, 75, 76)", () => {
    const h = MODULES.find((m) => m.id === "hackathons")!;
    expect(h.soon).toBeUndefined();
    expect(h.groups.flatMap((g) => g.items.map((i) => i.label))).toEqual(["Overview", "Hackathons", "Member library", "Interests", "Reports"]);
    expect(moduleFor("/hackathons/events/abc").id).toBe("hackathons");
  });
  it("MENU4 Students has no Upload entry: students come in through Chapters and the OSF payment (DC-217)", () => {
    const items = MODULES.flatMap((m) => m.groups.flatMap((g) => g.items.map((i) => i.href)));
    expect(items).toContain("/students");
    expect(items).not.toContain("/students/upload");
  });
  it("MENU5 Students sits in the Chapters group, right after Chapters (board 102, DC-223)", () => {
    const g = MODULES.find((m) => m.id === "platform")!.groups.find((x) => x.title === "Chapters")!;
    expect(g.items.map((i) => i.label).slice(0, 2)).toEqual(["Chapters", "Students"]);
  });
});
