import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(__dirname, "../..");
// OSF tables must never be created, altered or dropped by this app's migrations (CLAUDE.md §7).
const OSF_TABLES = ["speakers", "episodes", "episode_speakers", "episode_registrations", "domains", "tips", "hall_of_fame", "speaker_applications", "site_settings"];

describe("DOS Club One guardrails", () => {
  it("GRD-10 migrations never touch OSF tables", () => {
    const dir = path.join(ROOT, "prisma/migrations");
    const hits: string[] = [];
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      const f = path.join(dir, d.name, "migration.sql");
      if (!d.isDirectory() || !existsSync(f)) continue;
      const sql = readFileSync(f, "utf8").toLowerCase();
      for (const t of OSF_TABLES) {
        const re = new RegExp(`(create|alter|drop)\\s+table\\s+(if\\s+(not\\s+)?exists\\s+)?(only\\s+)?("?public"?\\.)?"?${t}"?(\\s|\\()`);
        if (re.test(sql)) hits.push(`${d.name}: ${t}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it("GRD-11 required project docs exist and archived rules are not live", () => {
    for (const f of ["CLAUDE.md", "docs/SCOPE.md", "docs/PLAN.md", "docs/DECISIONS.md", "docs/PROGRESS.md"]) {
      expect(existsSync(path.join(ROOT, f)), f).toBe(true);
    }
    expect(existsSync(path.join(ROOT, "docs/archive/t-portal/CLAUDE.md"))).toBe(true);
  });

  it("GRD-12 keep-alive route exists and is cron-scheduled", () => {
    const vercel = JSON.parse(readFileSync(path.join(ROOT, "vercel.json"), "utf8"));
    expect(vercel.crons?.some((c: { path: string }) => c.path === "/api/keepalive")).toBe(true);
    expect(existsSync(path.join(ROOT, "src/app/api/keepalive/route.ts"))).toBe(true);
  });

  it("GRD-13 email palette colours all exist in tokens.css", () => {
    const tokens = readFileSync(path.join(ROOT, "src/styles/tokens.css"), "utf8").toUpperCase();
    const palette = JSON.parse(readFileSync(path.join(ROOT, "src/server/email/palette.json"), "utf8")) as Record<string, string>;
    const missing = Object.entries(palette).filter(([, v]) => !tokens.includes(v.toUpperCase())).map(([k]) => k);
    expect(missing).toEqual([]);
  });

  it("GRD-14 the pre-push check exists, runs the full preflight, and is switched on for every clone", () => {
    const hook = path.join(ROOT, ".githooks/pre-push");
    expect(existsSync(hook)).toBe(true);
    expect(readFileSync(hook, "utf8")).toContain("npm run preflight");
    expect((statSync(hook).mode & 0o111) !== 0).toBe(true);
    const pkg = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts.preflight).toBe("npm run verify && npm run build");
    expect(pkg.scripts.prepare).toContain("core.hooksPath .githooks");
  });

  it("GRD-15 no label is styled as a button (a label inside a form field takes the field label's layout and drifts out of line)", () => {
    const hits: string[] = [];
    const walk = (dir: string) => {
      for (const d of readdirSync(dir, { withFileTypes: true })) {
        const f = path.join(dir, d.name);
        if (d.isDirectory()) walk(f);
        else if (/\.tsx$/.test(d.name) && /<label[^>]*one-btn/.test(readFileSync(f, "utf8"))) hits.push(path.relative(ROOT, f));
      }
    };
    walk(path.join(ROOT, "src"));
    expect(hits).toEqual([]);
  });
});
