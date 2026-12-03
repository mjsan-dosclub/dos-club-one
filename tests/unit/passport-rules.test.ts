import { describe, expect, it } from "vitest";
import { isPassportId, newPassportId, passportChoicesSchema, passportCheckUrl, passportFileName, speakerLine } from "@/lib/passport";

describe("Passport rules (DC-121 to DC-123)", () => {
  it("PSP-01 the Passport ID is DOSCLUB-PASS-XXXX-XXXX with no look-alike characters, and 5,000 of them never clash", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 5000; i++) {
      const id = newPassportId();
      expect(id).toMatch(/^DOSCLUB-PASS-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      expect(id.slice("DOSCLUB-PASS-".length)).not.toMatch(/[01OIL]/);
      expect(isPassportId(id)).toBe(true);
      seen.add(id);
    }
    expect(seen.size).toBe(5000);
    expect(isPassportId("DOSCLUB-PASS-7K4Q-9M2")).toBe(false);
    expect(isPassportId("DOSCLUB-PASS-0K4Q-9M2X")).toBe(false); // zero is not allowed
    expect(isPassportId("dosclub-pass-7k4q-9m2x")).toBe(false); // the check upper-cases before testing
  });

  it("PSP-02 the PDF file name and the public check address follow the owner's rules", () => {
    expect(passportFileName("DOSCLUB-PASS-7K4Q-9M2X")).toBe("DOS-Club-Passport-DOSCLUB-PASS-7K4Q-9M2X.pdf");
    expect(passportCheckUrl("DOSCLUB-PASS-7K4Q-9M2X")).toBe("https://osf.descienceosclub.com/verify/passport/DOSCLUB-PASS-7K4Q-9M2X");
  });

  it("PSP-03 the contact choices are two yes/no switches and nothing else", () => {
    expect(passportChoicesSchema.safeParse({ showEmail: true, showMobile: false }).success).toBe(true);
    expect(passportChoicesSchema.safeParse({ showEmail: true }).success).toBe(false);
    expect(passportChoicesSchema.safeParse({ showEmail: true, showMobile: false, hideSkills: true }).success).toBe(false); // sections cannot be hidden
  });

  it("PSP-04 a speaker is shown by name and designation, never the company", () => {
    expect(speakerLine("Sample Speaker", "Software Engineer")).toBe("Sample Speaker, Software Engineer");
    expect(speakerLine("Sample Speaker", null)).toBe("Sample Speaker");
    expect(speakerLine(null, null)).toBe("");
  });
});
