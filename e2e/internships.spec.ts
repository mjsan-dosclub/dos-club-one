import { execSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { statePath } from "./util";

// Fake dev-seed student: index 8 → student9@example.test, +919000010008.
const STUDENT = { email: "student9@example.test", phone: "90000 10008" };
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
// Admin pages keep the owner's designed colours (DC-246, owner chat 9 Dec 2026), so the colour-contrast rule is off there only; every other rule runs. Student pages skip just the active menu item and the green status badge and the designed buttons (DC-247).
async function axe(p: Page, adminColours = false) {
  const b = new AxeBuilder({ page: p }).exclude(".m-nav-on").exclude("[class*=one-badge]").exclude(".m-pill-on").exclude(".one-btn").withTags(["wcag2a", "wcag2aa", "wcag21aa"]);
  const r = await (adminColours ? b.disableRules(["color-contrast"]) : b).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
}
const pdf = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(1500, 32)]);

test("INT-09 / CP-01 admin creates a program and assigns a student; student plans a career and uploads a weekly report; admin accepts it", async ({ page, browser, context }) => {
  // Admin: create the program and assign the student
  const admin = await browser.newContext({ storageState: statePath("SUPER_ADMIN") });
  const ap = await admin.newPage();
  await ap.goto("/internships");
  await ap.getByRole("button", { name: "New program" }).click();
  const dlg = ap.getByRole("dialog", { name: "New internship program" });
  await dlg.getByLabel("Company (client) name").fill("Nordlicht Analytics GmbH");
  await dlg.getByLabel("Mentor name").fill("Anna Weber");
  await dlg.getByLabel("Program title").fill("Data Analyst Intern (E2E)");
  await dlg.getByLabel("Description").fill("Build weekly dashboards and clean sales data with the Berlin analytics team.");
  await dlg.getByLabel("Country").fill("Germany");
  await dlg.getByLabel("City").fill("Berlin");
  await dlg.getByLabel("Work mode").selectOption("REMOTE");
  await dlg.getByLabel("Number of resources").fill("3");
  await dlg.getByLabel("Duration", { exact: true }).fill("4");
  await dlg.getByLabel("Start date").fill(daysAgo(10));
  await dlg.getByLabel("Status").selectOption("ONGOING");
  await dlg.getByRole("button", { name: "Create program" }).click();
  await expect(ap).toHaveURL(/\/internships\/[0-9a-f-]{36}$/);
  await expect(ap.getByTestId("program-facts")).toContainText("3 (0 assigned, 3 seat(s) left)");
  await ap.getByRole("button", { name: /^Assign students/ }).click();
  const as = ap.getByRole("dialog", { name: "Assign students" });
  await as.getByLabel("Search by name, email or student code").fill(STUDENT.email);
  await expect(as.getByTestId("candidate-table").locator("tbody tr")).toHaveCount(1);
  await as.getByTestId("candidate-table").getByRole("checkbox").check();
  await as.getByRole("button", { name: "Assign 1" }).click();
  await expect(ap.getByTestId("assignment-table").locator("tbody tr")).toHaveCount(1);
  const code = (await ap.getByTestId("assignment-table").locator("tbody tr .mono").first().textContent())!.trim();

  // Student: a One member with a complete profile (the old sign-up pages no longer exist)
  const out = execSync(`npx tsx e2e/ui-student-flow-fixture.ts ${STUDENT.email}`, { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await context.addCookies([{ name: "dos_member_session", value: out.match(/TOKEN:(\S+)/)![1]!, url: "http://localhost:3100" }]);

  // CP-01: the career plan is its own page; the profile has no target-role picker
  await page.goto("/student/career-plan");
  await page.locator(".cp-role-box").click();
  await page.getByRole("combobox", { name: "Target role (the job you're aiming for)" }).fill("enterprise arch");
  await page.getByRole("option", { name: /Enterprise Architect/ }).click();
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(page.locator(".cp-gap")).toHaveCount(5);
  await expect(page.getByTestId("cp-summary")).toBeVisible();
  await page.goto("/student/profile");
  await expect(page.locator("#fold-skills .fold-t")).toHaveText("Key skills & tools");
  await expect(page.getByLabel("Target role (the job you're aiming for)")).toHaveCount(0);

  // INT-09: student sees the program (board 47) and uploads week 1
  await page.goto("/student/internships");
  const prog = page.getByTestId("my-program");
  await expect(prog).toContainText("Data Analyst Intern (E2E)");
  await expect(prog).toContainText("Nordlicht Analytics GmbH");
  await expect(prog).toContainText("Mentor: Anna Weber");
  const w1 = page.getByTestId("my-week-1");
  await w1.getByRole("button", { name: "Upload" }).click();
  const up = page.getByRole("dialog", { name: "Week 1 report" });
  await up.getByLabel("Report file").setInputFiles({ name: "notes.zip", mimeType: "application/zip", buffer: Buffer.from("PK\x03\x04 archive") });
  await up.getByRole("button", { name: "Submit report" }).click();
  await expect(up.getByRole("alert")).toContainText("Compressed files");
  await up.getByLabel("Report file").setInputFiles({ name: "week1-report.pdf", mimeType: "application/pdf", buffer: pdf });
  await up.getByLabel(/Note for your coordinator/).fill("Cleaned the March sales data.");
  await up.getByRole("button", { name: "Submit report" }).click();
  await expect(w1).toContainText("Submitted");
  // 4-week program started 10 days ago: week 2 is the current week and open, week 3 has not started
  await expect(prog.getByRole("button", { name: "Submit week 2 report" })).toBeVisible();
  await expect(page.getByTestId("my-week-3")).toHaveCount(0);

  // Admin reviews and accepts week 1
  await ap.reload();
  await ap.getByTestId(`week-${code}-1`).click();
  const rv = ap.getByRole("dialog", { name: /^Week 1 report/ });
  await expect(rv).toContainText("week1-report.pdf");
  await expect(rv).toContainText("Cleaned the March sales data.");
  await rv.getByLabel("Feedback for the student").fill("Good start. Add hours per task next week.");
  await rv.getByRole("button", { name: "Accept" }).click();
  await expect(ap.getByTestId(`week-${code}-1`)).toHaveAttribute("data-state", "accepted");
  await expect(ap.getByTestId(`assignment-${code}`).getByTestId("row-attendance")).toHaveText("100%");

  // Student sees the feedback; accepted week can't be replaced
  await axe(ap, true); // admin colours as designed: colour contrast not checked here, every other rule is (DC-246)
  await page.reload();
  await expect(page.getByTestId("my-week-1").getByTestId("review-feedback")).toContainText("Add hours per task");
  await expect(page.getByTestId("my-week-1").getByRole("button", { name: /report$/ })).toHaveCount(0);
  await axe(page);
  await page.goto("/student/career-plan");
  await axe(page);
  await admin.close();
});
