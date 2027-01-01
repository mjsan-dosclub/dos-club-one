import { execSync } from "node:child_process";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { choose, statePath } from "./util";

const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

// Fake dev-seed student: index 4 → student5@example.test, +919000010004.
const STUDENT = { email: "student5@example.test", phone: "90000 10004" };

test("PRF-08 / UX-02 student picks a target role, rates a skill and adds a project; admin verifies a level; student sees the profile", async ({ page, browser, context }) => {
  // Student: a One member with a complete profile (the old sign-up pages and the 27-day attendance part no longer exist)
  const out = execSync(`npx tsx e2e/ui-student-flow-fixture.ts ${STUDENT.email}`, { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await context.addCookies([{ name: "dos_member_session", value: out.match(/TOKEN:(\S+)/)![1]!, url: "http://localhost:3100" }]);

  // Career plan (board 46): role box with Change, skill gaps with an Update dialog
  await page.goto("/student/career-plan");
  await page.locator(".cp-role-box").click();
  await page.getByRole("combobox", { name: "Target role (the job you're aiming for)" }).fill("enterprise arch");
  await page.getByRole("option", { name: /Enterprise Architect/ }).click();
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(page.locator(".cp-gap")).toHaveCount(5);
  await page.locator(".cp-gap", { hasText: "Solution architecture" }).getByRole("button", { name: "Update" }).click();
  const lv = page.getByRole("dialog", { name: "Update Solution architecture" });
  await lv.getByLabel("Your level").selectOption("4");
  await lv.getByRole("button", { name: "Save level" }).click();
  await expect(page.locator(".cp-gap", { hasText: "Solution architecture" })).toContainText("You: ");

  // Profile: a project with skills picked by everyday words
  await page.goto("/student/profile");
  await page.locator("#fold-projects > .fold-row button").click();
  await page.getByRole("button", { name: "Add project" }).click();
  const dlg = page.getByRole("dialog", { name: "Add: projects" });
  await dlg.getByLabel("Title").fill("College event portal");
  await dlg.getByLabel("What did you build and what was your part?").fill("Designed the architecture and APIs for our symposium registrations.");
  await dlg.getByLabel("Link (GitHub, demo…)").fill("https://github.com/example/event-portal");
  // UX-02: type-to-search skill picker with everyday words; names, not codes
  await dlg.getByRole("combobox", { name: "Skills used (up to 10)" }).fill("microservices");
  const opt = dlg.getByRole("option", { name: /Solution architecture/ });
  await expect(opt).toContainText("matches “microservices”");
  await opt.click();
  await expect(dlg.getByRole("button", { name: "Remove Solution architecture" })).toBeVisible();
  await dlg.getByRole("combobox", { name: "Skills used (up to 10)" }).fill("python");
  await dlg.getByRole("combobox", { name: "Skills used (up to 10)" }).press("Enter"); // keyboard pick of the top match
  await expect(dlg.getByRole("button", { name: "Remove Programming/software development" })).toBeVisible();
  await expect(dlg.getByText(/\bARCH\b|\bPROG\b/)).toHaveCount(0);
  // UX-01: month fields are Month + Year dropdowns
  await dlg.getByLabel("Started: month").selectOption({ label: "Jun" });
  await dlg.getByLabel("Started: year").selectOption("2025");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(page.getByTestId("list-projects")).toContainText("College event portal");
  await expect(page.getByTestId("list-projects")).toContainText("Jun 2025");
  await expect(page.getByTestId("list-projects")).toContainText("Solution architecture");
  await expect(page.getByTestId("completeness")).not.toHaveText("0%");

  // Admin: verify Solution architecture at L3 on the student's page
  const admin = await browser.newContext({ storageState: statePath("ADMIN") });
  const ap = await admin.newPage();
  await ap.goto("/students");
  await ap.getByLabel("Search students").fill(STUDENT.email);
  await expect(ap.getByTestId("result-count")).toHaveText(/^1 student ·/);
  await ap.getByRole("button", { name: /^Preview / }).click();
  await ap.getByRole("link", { name: "Skills, projects & attendance" }).click();
  await expect(ap.getByText("College event portal")).toBeVisible();
  await ap.getByLabel("Verified level for Solution architecture").selectOption("3");
  await ap.getByTestId("save-levels").click();
  await expect(ap.getByTestId("toast").filter({ hasText: "Verified levels saved" })).toBeVisible();
  await admin.close();
});

test.describe("insights", () => {
  test.use({ storageState: statePath("SUPER_ADMIN") });
  test("INS-06 insights page with a chapter filter renders every section; axe clean", async ({ page }) => {
    await page.goto("/insights");
    await expect(page.getByTestId("adoption")).toBeVisible();
    await expect(page.getByTestId("readiness-breakdown")).toBeVisible();
    await expect(page.getByTestId("skill-gaps").locator("li").first()).toBeVisible();
    await expect(page.getByTestId("heatmap")).toBeVisible();
    await expect(page.getByTestId("top-roles")).toBeVisible();
    await choose(page, "Chapter", { label: "Demo University" }, true); // a college chapter with seeded students; the first option is the common chapter, which has none
    await page.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(/chapter=[\w-]{1,64}/);
    expect(page.url()).not.toMatch(/@|%40/); // only ids in the URL
    await expect(page.getByTestId("adoption")).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).disableRules(["color-contrast"]).analyze(); // designed colours kept (DC-378)
    expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
});
