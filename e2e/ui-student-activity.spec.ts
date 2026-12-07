import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// DSC-37: the Event activity card on the Super Admin student page (board 32 content, members only, found by the member's sign-in email).
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const run = (script: string, args = "") => {
  const o = execSync(`npx tsx ${script} ${args}`, { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  const g = (k: string) => o.match(new RegExp(`${k}:(\\S+)`))![1]!;
  return { token: g("TOKEN"), code: g("CODE") };
};

test("DSC-37 a member's sessions, minutes and attendance show on the student page", async ({ page, context }) => {
  const f = run("e2e/ui-student-activity-fixture.ts");
  await context.addCookies([{ name: "dos_session", value: f.token, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1300 });
  await page.goto(`/students/${f.code}`);
  const card = page.locator("section", { has: page.getByText("Event activity", { exact: true }) });
  await expect(card.locator(".stp-ev-stats > div")).toHaveText(["Registrations2", "Events attended1", "Present1", "Partial0", "Absent0", "Minutes on Zoom0"]);
  await expect(card.getByText("Newest event first. Current college and year are shown above; these are not historical academic snapshots.")).toBeVisible();
  const rows = card.locator(".stp-ev-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Episode 9932");
  await expect(rows.nth(0)).toContainText("Registered 18 Nov 2026");
  await expect(rows.nth(0)).toContainText("Attendance not available");
  await expect(rows.nth(1)).toContainText("Episode 9931");
  await expect(rows.nth(1)).toContainText("Present");
  await expect(rows.nth(1)).toContainText("Admin adjusted");
  await expect(rows.nth(1).getByRole("link", { name: "Mark present / absent" })).toHaveAttribute("href", /\/events\/\d+\/attendance$/);
  await page.screenshot({ path: "docs/shots/student-event-activity-built.png", fullPage: true });
});

test("DSC-37 a member who never registered for a session sees the empty state", async ({ page, context }) => {
  const f = run("e2e/ui-adm-student-fixture.ts", "2");
  await context.addCookies([{ name: "dos_session", value: f.token, url: "http://localhost:3100" }]);
  await page.goto(`/students/${f.code}`);
  await expect(page.getByText("Not registered for any session yet.")).toBeVisible();
});
