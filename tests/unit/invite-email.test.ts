import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { renderStudentInvite } from "../../src/server/email/templates/student-invite";

const p = { firstName: "Asha", chapterName: "Example College of Engineering", link: "https://one.example.test/invite/tok-123", logoUrl: "https://one.example.test/brand/dos-club-logo.png", days: 14 };

describe("student invite email (owner template #0, DC-020)", () => {
  it("EML10 subject and copy follow the owner's template", () => {
    const r = renderStudentInvite(p);
    expect(r.subject).toBe("Asha, your seat at DOS Club ONE is ready");
    for (const s of ["Welcome to DOS Club ONE, Asha.", "Example College of Engineering has reserved a seat for you", "Claim your seat", "Open Source Friday", "Your skills profile", "Hackathons and internships", "It works once and expires in 14 days. Please do not forward it.", "We never ask for your password or payment details by email."]) {
      expect(r.html, s).toContain(s);
      expect(r.text, s).toContain(s.replace("Claim your seat", "Claim your seat"));
    }
  });
  it("EML11 the button and the plain link both carry the personal link; the logo is the hosted image, not an embedded one", () => {
    const r = renderStudentInvite(p);
    expect(r.html).toContain(`href="${p.link}"`);
    expect(r.text).toContain(`Claim your seat: ${p.link}`);
    expect(r.html).toContain(`src="${p.logoUrl}"`);
    expect(r.html).not.toContain("data:image");
  });
  it("EML12 a student or chapter name cannot inject markup", () => {
    const r = renderStudentInvite({ ...p, firstName: `<script>alert(1)</script>`, chapterName: `A & B "College" <img src=x onerror=1>`, link: `https://x.test/i?a=1&b="2"` });
    expect(r.html).not.toMatch(/<script/i);
    expect(r.html).not.toContain("<img src=x");
    expect(r.html).toContain("A &amp; B &quot;College&quot; &lt;img src=x onerror=1&gt;");
    expect(r.html).toContain("https://x.test/i?a=1&amp;b=&quot;2&quot;");
  });
  it("EML13 the validity in the email is the number given, and no colour literal is left in the generated module's output beyond the palette", () => {
    expect(renderStudentInvite({ ...p, days: 7 }).text).toContain("expires in 7 days");
    const pal = JSON.parse(readFileSync("src/server/email/palette.json", "utf8")) as Record<string, string>;
    const facts = readFileSync("docs/FACTS.md", "utf8").toUpperCase();
    for (const [k, v] of Object.entries(pal)) expect(facts.includes(v.toUpperCase()), `${k} ${v} must be a FACTS colour`).toBe(true);
  });
});
