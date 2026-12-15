import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { createProgram } from "@/server/internships";
import { resetData, signedIn } from "../helpers";

// NYR-01 (DC-353 D, 1 Jan 2027 rehearsal): at 01:30 IST on 1 Jan 2027 it is still 31 Dec in UTC. Codes and years follow India time, never UTC.
const program = { companyName: "Nordlicht Analytics GmbH", mentorName: "Anna Weber", title: "Data Analyst Intern", description: "Build weekly dashboards and clean sales data with the Berlin team every week.", country: "Germany", city: "Berlin", workMode: "REMOTE", seats: 2, durationValue: 4, durationUnit: "WEEKS", startDate: "2027-01-15", status: "OPEN" };

describe("new year rehearsal (IST)", () => {
  beforeEach(async () => { await resetData(); await db.internshipProgram.deleteMany({}); });
  afterEach(async () => { vi.useRealTimers(); await db.internshipProgram.deleteMany({}); });

  it("NYR-01 a program made at 01:30 IST on 1 Jan 2027 gets a 2027 code, and one at 23:30 IST on 31 Dec gets 2026", async () => {
    const { admin } = await signedIn("SUPER_ADMIN");
    const meta = { ip: "127.0.0.1", userAgent: "test" };
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-31T18:00:00Z") }); // 23:30 IST, 31 Dec 2026
    const a = await createProgram(program, admin as never, meta as never);
    vi.setSystemTime(new Date("2026-12-31T20:00:00Z")); // 01:30 IST, 1 Jan 2027, still 31 Dec in UTC
    const b = await createProgram(program, admin as never, meta as never);
    expect(a.code).toBe("INT-2026-001");
    expect(b.code).toBe("INT-2027-001");
  });
});
