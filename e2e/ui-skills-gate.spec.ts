import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// SKL02: a registered student with no mobile is sent to the details form (never a 400/500), saves it, and Skills then opens.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

test("SKL02 a student with no mobile is asked for it at sign-in, then Skills opens", async ({ page, context }) => {
  const out = execSync("npx tsx e2e/ui-skills-gate-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await context.addCookies([{ name: "dos_member_session", value: out.match(/TOKEN:(\S+)/)![1]!, url: "http://localhost:3100" }]);
  const res = await page.goto("/student");
  expect(res?.status()).toBeLessThan(400);
  await expect(page).toHaveURL(/\/sign-in\/first-time/);
  await expect(page.getByLabel(/Mobile number/)).toBeVisible();
  await page.getByLabel(/Mobile number/).fill("9000077777");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).not.toHaveURL(/first-time/);
  await page.goto("/student");
  await expect(page.getByRole("heading", { level: 1, name: "Skills" })).toBeVisible();
});
