import { describe, it, expect } from "vitest";
import { educationSchema, internshipSchema, projectDetailSchema, certificationSchema, accomplishmentSchema } from "@/lib/validation/profile";
import { istToday } from "@/lib/normalize";

// DC-323: dates cannot be in the future where the thing already happened and a finish is never before its start. All "today" values are India time (IST).
const today = istToday();
const year = Number(today.slice(0, 4));
const month = today.slice(0, 7);
const addMonths = (ym: string, n: number) => { const [y, m] = ym.split("-").map(Number) as [number, number]; const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}`; };
const msg = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, field: string) => r.error?.issues.find((i) => i.path[0] === field)?.message;

const edu = { level: "UG", institution: "Sample College of Engineering", board: "Sample University", course: "B.E.", specialization: "Computer Science", medium: "English", startYear: "2022", endYear: "2026", ongoing: false, gradingSystem: "CGPA_10", score: "8.2" };
const intern = { organisation: "Sample Tech Pvt Ltd", role: "Software intern", startMonth: "2025-06", endMonth: "2025-08", description: "Built the sign-up and check-in pages for the college events." };
const project = { title: "College event portal", description: "Built the sign-up and check-in pages.", startMonth: "2025-06", endMonth: "2025-08" };

describe("education years", () => {
  it("accepts a normal course", () => expect(educationSchema.safeParse(edu).success).toBe(true));
  it("refuses a start year in the future and says what to choose", () => {
    const r = educationSchema.safeParse({ ...edu, startYear: String(year + 1), endYear: "", ongoing: true, score: "" });
    expect(r.success).toBe(false);
    expect(msg(r, "startYear")).toBe(`Start year is in the future. Choose ${year} or earlier.`);
  });
  it("refuses an end year before the start year", () => expect(msg(educationSchema.safeParse({ ...edu, startYear: "2026", endYear: "2024" }), "endYear")).toBe("End year is before start year"));
  it("allows a future passing year only while currently studying", () => {
    expect(msg(educationSchema.safeParse({ ...edu, endYear: String(year + 1), ongoing: false }), "endYear")).toContain("Currently studying");
    expect(educationSchema.safeParse({ ...edu, startYear: String(year - 1), endYear: String(year + 2), ongoing: true, score: "" }).success).toBe(true);
  });
});

describe("internship and project months", () => {
  for (const [name, schema, base] of [["internship", internshipSchema, intern], ["project", projectDetailSchema, project]] as const) {
    it(`${name}: accepts this month as the start`, () => expect(schema.safeParse({ ...base, startMonth: month, endMonth: "" }).success).toBe(true));
    it(`${name}: refuses a start next month`, () => expect(msg(schema.safeParse({ ...base, startMonth: addMonths(month, 1), endMonth: "" }), "startMonth")).toBe("Start is in the future. Choose this month or earlier."));
    it(`${name}: refuses a finish in the future and points to leaving it blank`, () => expect(msg(schema.safeParse({ ...base, startMonth: addMonths(month, -2), endMonth: addMonths(month, 1) }), "endMonth")).toBe("End is in the future. Leave it blank if it is still going on."));
    it(`${name}: refuses a finish before the start, also in the same year`, () => {
      expect(msg(schema.safeParse({ ...base, startMonth: "2025-09", endMonth: "2025-06" }), "endMonth")).toBe("End is before start");
      expect(msg(schema.safeParse({ ...base, startMonth: "2025-09", endMonth: "2024-12" }), "endMonth")).toBe("End is before start");
    });
  }
});

describe("certification and accomplishment dates", () => {
  const cert = { name: "Sample Cloud Practitioner", issuer: "Sample Academy", issueDate: "2025-01-10", expiryDate: "2028-01-10" };
  it("accepts a past issue date and a future expiry", () => expect(certificationSchema.safeParse(cert).success).toBe(true));
  it("refuses an issue date in the future", () => expect(msg(certificationSchema.safeParse({ ...cert, issueDate: `${year + 1}-01-01`, expiryDate: "" }), "issueDate")).toBe("Issue date is in the future. Choose today or earlier."));
  it("refuses an expiry before the issue date", () => expect(msg(certificationSchema.safeParse({ ...cert, expiryDate: "2024-01-01" }), "expiryDate")).toBe("Expiry is before issue date"));
  const acc = { type: "AWARD", title: "Best project award", date: "2025-03-02" };
  it("accepts today and refuses tomorrow for an accomplishment", () => {
    expect(accomplishmentSchema.safeParse({ ...acc, date: today }).success).toBe(true);
    expect(msg(accomplishmentSchema.safeParse({ ...acc, date: `${year + 1}-01-01` }), "date")).toBe("Date is in the future. Choose today or earlier.");
  });
});
