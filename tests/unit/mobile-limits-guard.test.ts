import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Guard (SEC review): no route of the phone's API can be added without a rate limit.
const ROOT = path.join(process.cwd(), "src/app/api/mobile");
function routes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? routes(path.join(dir, e.name)) : e.name === "route.ts" ? [path.join(dir, e.name)] : []));
}
const rel = (f: string) => path.relative(ROOT, f).replace(/\/route\.ts$/, "");
const PUBLIC = ["auth/apple", "auth/start", "auth/return", "auth/token", "invite", "sign-in-speakers", "chapter-reminder", "certificate-file", "passport-file", "receipt-file"];
const NO_LIMIT = ["me", "auth/logout"]; // /me must never answer 429 (the app would read it as a ended session); logout only deletes the caller's own session

describe("SEC-RTL-6 every route of the phone's API is rate limited", () => {
  const all = routes(ROOT);
  it("finds the routes", () => expect(all.length).toBeGreaterThan(40));
  for (const f of all) {
    const name = rel(f);
    const src = readFileSync(f, "utf8");
    if (NO_LIMIT.includes(name)) continue;
    if (PUBLIC.includes(name)) {
      it(`${name} limits by address`, () => expect(src).toContain("ipLimit("));
    } else {
      it(`${name} limits by member`, () => expect(src).toContain("memberLimit("));
    }
  }
});
