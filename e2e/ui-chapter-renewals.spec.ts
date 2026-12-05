import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-34 Chapter renewals list (board 97) and DSC-35 Renewal actions (board 98) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-chapter-renewals-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", GREEN = "rgb(47, 138, 54)", TINT = "rgb(230, 243, 231)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };

test("DSC-34 Chapter renewals list matches board 97 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/chapter-renewals?status=all&search=Cr%20");
  await expect(page.getByRole("heading", { level: 1, name: "Chapter renewals" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Colleges pay offline. Record the payment here to renew a chapter.");
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN), "color", "background-color"])).toEqual({ height: "41px", ...BTN, color: "rgb(16, 34, 43)", "background-color": WHITE });
  expect.soft(await style(page, ".cr-filters", ["column-gap", "margin-bottom"])).toEqual({ "column-gap": "8px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".cr-search-in", ["border-radius", "padding-top", "padding-left", "font-size", "min-width"])).toEqual({ "border-radius": "999px", "padding-top": "10px", "padding-left": "16px", "font-size": "13.5px", "min-width": "260px" });
  expect.soft(await style(page, ".cr-chip-on", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px", "font-weight": "600", color: GREEN, "background-color": TINT });
  expect.soft(await style(page, ".cr-chip:not(.cr-chip-on)", ["font-weight", "color", "background-color", "border-top-color"])).toEqual({ "font-weight": "500", color: MUTED, "background-color": WHITE, "border-top-color": BORDER });
  await expect(page.locator(".cr-th > div")).toHaveText(["Chapter", "Ends", "Status", "Seats used", "Email to college admin", "Action"]);
  expect.soft(await style(page, ".cr-table", ["border-radius", "border-top-color", "overflow-x"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden" });
  expect.soft(await style(page, ".cr-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", color: MUTED, "background-color": BG });
  expect.soft(await style(page, ".cr-row", ["column-gap", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "background-color": WHITE });
  expect.soft(await style(page, ".cr-name", ["font-weight"])).toEqual({ "font-weight": "700" });
  const rows = page.locator(".cr-row");
  await expect(rows).toHaveCount(4);
  await expect(rows.filter({ hasText: "Cr Active College" }).locator("> div")).toHaveText(["Cr Active College", /^\d{1,2} \w{3} 20\d\d$/, "Active", "0 of 75", /30 ✓.*bounced/, "Renew"]);
  await expect(rows.filter({ hasText: "Cr Grace College" }).locator(".one-badge")).toHaveText("Grace");
  await expect(rows.filter({ hasText: "Cr Exception College" }).locator(".one-badge").nth(1)).toHaveText(/^Until \d/);
  expect.soft(await style(page, ".cr-tick", ["margin-right", "font-size", "color"], 1)).toEqual({ "margin-right": "8px", "font-size": "12.5px", color: "rgb(184, 199, 207)" });
  await expect(page.locator(".cr-warn-t")).toHaveText("1 renewal email bounced");
  await page.screenshot({ path: "docs/shots/97-built.png", fullPage: true });
});

test("DSC-34 empty state and CSV", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.goto("/chapter-renewals?status=soon&search=zzzz-none");
  await expect(page.locator(".cr-state .cr-state-title")).toHaveText("No chapters are due");
  const res = await page.request.get("/chapter-renewals/export?status=all&search=Cr%20");
  expect(res.status()).toBe(200);
  expect(await res.text()).toContain("Cr Grace College");
});

test("DSC-35 Renewal actions matches board 98 at 1280px; refused and good submissions", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/chapter-renewals?status=all&search=Cr%20Active");
  await page.getByRole("link", { name: "Renew", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Renewal actions on a chapter" })).toBeVisible();
  await expect(page.locator(".cr-card-t")).toHaveText(["Renew Cr Active College", "Extend the term", "Allow access for a limited time", "Suspend this chapter"]);
  expect.soft(await style(page, ".cr-grid", ["column-gap", "align-items"])).toEqual({ "column-gap": "22px", "align-items": "start" });
  expect.soft(await style(page, ".cr-card", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "26px", "padding-left": "26px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".cr-card-t", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".cr-card-d", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13.5px", "line-height": "20.25px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".cr-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".cr-in", ["padding-top", "padding-left", "border-radius", "font-size", "border-top-color"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "12px", "font-size": "14px", "border-top-color": BORDER });
  expect.soft(await style(page, ".cr-hint", ["font-size", "margin-top", "color"])).toEqual({ "font-size": "12px", "margin-top": "5px", color: MUTED });
  expect.soft(await style(page, ".cr-due", ["padding-top", "padding-left", "border-radius", "font-size", "background-color"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "12px", "font-size": "13.5px", "background-color": BG });
  expect.soft(await style(page, ".cr-actions", ["margin-top", "column-gap", "justify-content"])).toEqual({ "margin-top": "16px", "column-gap": "10px", "justify-content": "flex-end" });
  expect.soft(await style(page, ".cr-actions .one-btn:not(.one-btn-ghost)", ["height", "background-color", "color", ...Object.keys(BTN)])).toEqual({ height: "41px", "background-color": GREEN, color: WHITE, ...BTN });
  await expect(page.locator(".cr-due")).toHaveText("Amount due, calculated75 seats x Rs 1,000 = Rs 75,000");
  await page.screenshot({ path: "docs/shots/98-built.png", fullPage: true });
  // a missing reference is refused with a message, nothing is changed
  await page.locator('input[name="amountReceived"]').fill("75000");
  await page.getByRole("button", { name: "Record renewal" }).click();
  await expect(page.locator(".cr-card").first().locator(".one-error")).toBeVisible();
  // suspend with a reason
  await page.locator('.cr-card:has-text("Suspend this chapter") input[name="reason"]').fill("Cheque bounced");
  await page.getByRole("button", { name: "Suspend chapter" }).click();
  await expect(page).toHaveURL(/done=suspended/);
  await expect(page.getByText("Chapter suspended.")).toBeVisible();
});

test("DSC-35 a good renewal is recorded and the list shows it", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.goto("/chapter-renewals?status=all&search=Cr%20Grace");
  await page.getByRole("link", { name: "Renew", exact: true }).click();
  await page.locator('input[name="amountReceived"]').fill("40000");
  await page.locator('input[name="reference"]').fill("NEFT 123456");
  await page.getByRole("button", { name: "Record renewal" }).click();
  await expect(page).toHaveURL(/done=renewed/);
  await expect(page.getByText("Renewal recorded.")).toBeVisible();
  await expect(page.locator(".cr-row", { hasText: "Cr Grace College" }).locator(".one-badge").first()).toHaveText("Active");
});
