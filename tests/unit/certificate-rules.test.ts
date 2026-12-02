import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { CERTIFICATE_ID_RE, certificateFileName, certificateNameSchema, earnsCertificate, isCertificateId, newCertificateId, printedName, sessionDateLong, verifyUrl } from "../../src/lib/certificate";

describe("certificate rules (DC-053 F)", () => {
  it("CRT01 IDs are random, shaped OSF-XXXX-XXXX-XXXX, without confusing letters or the episode", () => {
    const ids = new Set(Array.from({ length: 500 }, newCertificateId));
    expect(ids.size).toBe(500);
    for (const id of ids) {
      expect(id).toMatch(CERTIFICATE_ID_RE);
      expect(id.slice(4)).not.toMatch(/[01OIL]/);
    }
    expect(isCertificateId("OSF-EP21-S0001")).toBe(false);
    expect(isCertificateId("OSF-7K4Q-9M2X-TD6B")).toBe(true);
  });
  it("CRT02 name printed in capitals with single spaces; the verify address is the OSF one", () => {
    expect(printedName("  Asha   Ramakrishnan ")).toBe("ASHA RAMAKRISHNAN");
    expect(verifyUrl("OSF-7K4Q-9M2X-TD6B")).toBe("https://osf.descienceosclub.com/verify/OSF-7K4Q-9M2X-TD6B");
  });
  it("CRT03 name validation", () => {
    expect(certificateNameSchema.safeParse("Asha R.").success).toBe(true);
    expect(certificateNameSchema.safeParse("D'Souza-Rao").success).toBe(true);
    expect(certificateNameSchema.safeParse("A").success).toBe(false);
    expect(certificateNameSchema.safeParse("<b>x</b>").success).toBe(false);
    expect(certificateNameSchema.safeParse("1234").success).toBe(false);
  });
  it("CRT04 date line and file name follow the sample; 40:00 earns, 39:59 does not", () => {
    expect(sessionDateLong("2026-12-04")).toBe("Friday, December 4, 2026");
    expect(certificateFileName(21, "PARTICIPATION")).toBe("EP 21 Open Source Friday Participation Certificate");
    expect(certificateFileName(21, "RECOGNITION")).toBe("EP 21 Open Source Friday Speaker Recognition Certificate");
    expect(earnsCertificate(2400)).toBe(true);
    expect(earnsCertificate(2399)).toBe(false);
  });
  it("CRT05 certificate colours live only in palette.json (no hex colours in the renderer)", () => {
    const dir = path.join(process.cwd(), "src/server/certificate");
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".ts"))) {
      expect(readFileSync(path.join(dir, f), "utf8"), f).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    }
    expect(statSync(path.join(dir, "palette.json")).isFile()).toBe(true);
  });
});

import { linkedinDetails, LINKEDIN_ADD_HELP_URL } from "@/lib/certificate";
describe("LinkedIn copy details (OQ-43 option b)", () => {
  it("CRT-LI the values follow LinkedIn's form fields, the date is month and year in India time, the verify address is the public one", () => {
    const rows = linkedinDetails({ certificateTitle: "Open Source Friday Episode 21", certificateId: "OSF-ABCD-EFGH-JKMN", issuedAt: new Date("2026-12-31T20:00:00Z") });
    expect(rows.map((r) => r.label)).toEqual(["Name", "Issuing organization", "Issue date", "Credential ID", "Credential URL"]);
    expect(rows[1]!.value).toBe("Descience Opensource Club");
    expect(rows[2]!.value).toBe("January 2027"); // 1 Jan 01:30 IST
    expect(rows[4]!.value).toBe("https://osf.descienceosclub.com/verify/OSF-ABCD-EFGH-JKMN");
    expect(LINKEDIN_ADD_HELP_URL).toBe("https://www.linkedin.com/help/linkedin/answer/a567169");
  });
});
