import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";

// DSC-39 "Members not on this list yet" under the Super Admin Students list (DC-241, DC-243). No board draws it (OQ-226), so the section is measured against the ops table it is built from.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

test("DSC-39 Members not on this list yet: heading, table, reasons and Send reminder", async ({ page, context }) => {
  const out = execSync("npx tsx e2e/ui-members-pending-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await context.addCookies([{ name: "dos_session", value: out.match(/TOKEN:(\S+)/)![1]!, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/students");
  const sec = page.getByTestId("members-without-student");
  await expect(sec.getByRole("heading")).toHaveText(/^Members not on this list yet \(\d+\)$/);
  await expect(sec.locator(".ops-head > div")).toHaveText(["Email", "Name", "Chapter", "Why not listed", "Joined"]);
  const row = (n: number) => sec.locator(".ops-row", { hasText: `mp-fixture-${n}@example.test` });
  await expect(row(1)).toContainText("Not registered yet");
  await expect(row(2)).toContainText("Details missing");
  await expect(row(1)).toContainText(/\d{1,2} [A-Z][a-z]{2} \d{4}$/); // the date reads like the rest of the app, not as 2026-12-09
  await expect(sec.getByRole("button", { name: "Send reminder" })).toBeVisible();
  const m = await page.evaluate(() => {
    const g = (s: string) => { const cs = getComputedStyle(document.querySelector(s)!); return { fs: cs.fontSize, fw: cs.fontWeight, c: cs.color, mt: cs.marginTop, mb: cs.marginBottom, bg: cs.backgroundColor, br: cs.borderRadius, pad: cs.padding }; };
    return { sec: g(".mws-sec"), h: g(".mws-sec h2"), sub: g(".mws-sec p"), tbl: g(".mws-sec .ops-table"), head: g(".mws-sec .ops-head"), row: g(".mws-sec .ops-row:not(.ops-head)"), btn: g(".mws-remind .one-btn") };
  });
  expect(m.h).toMatchObject({ fs: "17px", fw: "600" });
  expect(m.sub).toMatchObject({ fs: "13px", c: "rgb(91, 111, 122)" });
  expect(m.head).toMatchObject({ fs: "11px", bg: "rgb(244, 247, 249)" });
  expect(m.btn).toMatchObject({ br: "999px" });
  await page.screenshot({ path: "docs/shots/102b-members-pending-built.png", fullPage: true });
});
