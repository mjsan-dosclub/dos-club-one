import { describe, expect, it } from "vitest";
import { zingSchema } from "@/lib/validation/zing";

// ZNL-01 (owner, 16 Dec 2026): a student can paste the link the way a browser shows it: with or without https://, with www or a country site. Only the real hosts are accepted.
const base = { useAnswers: "", showCard: "" };
const parse = (o: Record<string, string>) => zingSchema.safeParse({ ...base, ...o });
describe("zing profile links", () => {
  it("ZNL-01 LinkedIn and GitHub links are accepted without https:// and with www, and stored as https", () => {
    for (const v of ["linkedin.com/in/arun", "www.linkedin.com/in/arun", "https://in.linkedin.com/in/arun", "HTTPS://LinkedIn.com/in/arun/", " https://linkedin.com/in/arun "]) {
      const r = parse({ linkedin: v });
      expect(r.success, v).toBe(true);
      if (r.success) expect(r.data.linkedin).toMatch(/^https:\/\/([a-z]+\.)?linkedin\.com\/in\/arun/i);
    }
    for (const v of ["github.com/arun", "www.github.com/arun", "https://github.com/arun"]) {
      const r = parse({ github: v });
      expect(r.success, v).toBe(true);
      if (r.success) expect(r.data.github).toMatch(/^https:\/\/(www\.)?github\.com\/arun/i);
    }
  });
  it("ZNL-02 other sites, plain http and look-alike hosts are still refused", () => {
    for (const v of ["http://linkedin.com/in/arun", "https://notlinkedin.com/in/arun", "https://linkedin.com.evil.test/in/arun", "https://twitter.com/arun", "arun"]) expect(parse({ linkedin: v }).success, v).toBe(false);
    for (const v of ["http://github.com/arun", "https://github.com.evil.test/arun", "https://gitlab.com/arun"]) expect(parse({ github: v }).success, v).toBe(false);
  });
});
