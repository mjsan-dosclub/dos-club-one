import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-38 Edit chapter after DC-249: the fields a Super Admin can now change (seats, start date, college admin email) look and read like their editable neighbours.
// The page reuses the Add chapter form styles (one-field, one-input); the check is that the three formerly locked fields have exactly the editable College name field's measurements.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const PROPS = ["height", "padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color", "border-top-color", "border-top-width"];
const style = (page: Page, sel: string): Promise<Record<string, string>> =>
  page.evaluate(([s, ps]) => {
    const el = document.querySelector(s as string) as HTMLElement | null;
    if (!el) throw new Error(`no element ${s}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [sel, PROPS] as const);

test("DSC-38 Edit chapter: seats, start date and admin email are editable and match the College name field", async ({ page, context }) => {
  const out = execSync("npx tsx e2e/ui-chapters-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  await context.addCookies([{ name: "dos_session", value: out.match(/TOKEN:(\S+)/)![1]!, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/chapters");
  await page.getByRole("link", { name: "Ch Sample College of Engineering" }).first().click();
  await page.getByRole("link", { name: /^Edit/ }).first().click();
  await expect(page.getByRole("heading", { name: "Edit chapter" })).toBeVisible();
  // a chapter that started 100 days ago: nothing is locked any more
  for (const id of ["seats", "adminEmail"]) await expect(page.locator(`#${id}`)).toBeEditable();
  await expect(page.locator("#startsOn")).toBeEnabled();
  await expect(page.locator("#startsOn")).not.toHaveAttribute("aria-readonly", "true");
  await expect(page.locator("#seats-h")).toHaveText(/^\d+ in use\.$/);
  await expect(page.locator("#startsOn-h")).toHaveText("Changing it moves the end date too (52 weeks).");
  await expect(page.locator("#adminEmail-h")).toHaveText("It is the sign-in name. Changing it changes how the college admin signs in. To change the password use Reset college admin password.");
  const ref = await style(page, "#collegeName");
  expect.soft(await style(page, "#seats")).toEqual(ref);
  expect.soft(await style(page, "#adminEmail")).toEqual(ref);
  expect.soft(await style(page, "#startsOn")).toMatchObject({ height: ref.height!, "border-radius": ref["border-radius"]!, "font-size": ref["font-size"]!, "background-color": ref["background-color"]! });
  const help = await page.evaluate(() => ["#seats-h", "#startsOn-h", "#adminEmail-h"].map((s) => { const cs = getComputedStyle(document.querySelector(s)!); return [cs.fontSize, cs.color, cs.marginTop].join("|"); }));
  expect(new Set(help).size).toBe(1); // the three help lines look the same
  await page.screenshot({ path: "docs/shots/39b-edit-chapter-built.png", fullPage: true });
  // an email another admin already uses is refused with the field message, not a crash
  await page.locator("#adminEmail").fill("not-an-email");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("#adminEmail-h")).toHaveClass(/one-error/);
});
