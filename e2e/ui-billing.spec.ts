import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-33: Super Admin Billing settings (board 101) at 1280px, and saving.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-billing-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", GREEN = "rgb(47, 138, 54)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-33 Billing settings matches board 101 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/billing-settings");
  await expect(page.getByRole("heading", { level: 1, name: "Billing settings" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Prices, the payment gateway charge and GST. Super Admin only. Every change is logged.");
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  // rate card
  expect.soft(await style(page, "#bs-rate", ["border-radius", "border-top-color", "overflow-x"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden" });
  expect.soft(await style(page, "#bs-rate .bs-title", ["font-size", "font-weight", "padding-top", "padding-left"])).toEqual({ "font-size": "17px", "font-weight": "600", "padding-top": "18px", "padding-left": "18px" });
  await expect(page.locator("#bs-rate .bs-th > div")).toHaveText(["Tier", "Who pays it", "Price (Rs)"]);
  expect.soft(await style(page, "#bs-rate .bs-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", color: MUTED, "background-color": BG });
  const w = await widths(page, "#bs-rate .bs-th");
  const fr = w[2]! / 1;
  expect([w[0]! / fr, w[1]! / fr, w[2]! / fr].map((n) => Math.round(n * 10) / 10)).toEqual([2.2, 2.6, 1]);
  await expect(page.locator("#bs-rate .bs-row .bs-strong")).toHaveText(["Studying", "Passed out, under 1 year", "Passed out, over 1 year", "Corporate company"]);
  await expect(page.locator("#bs-rate .bs-pin").first()).toHaveValue("1000");
  await expect(page.locator("#bs-rate .bs-pin").nth(3)).toHaveValue("25,000");
  expect.soft(await style(page, "#bs-rate .bs-pin", ["width", "padding-top", "padding-left", "border-radius", "font-size", "font-weight", "text-align", "border-top-color"])).toEqual({ width: "110px", "padding-top": "10px", "padding-left": "14px", "border-radius": "12px", "font-size": "14px", "font-weight": "600", "text-align": "right", "border-top-color": BORDER });
  // two cards
  expect.soft(await style(page, ".bs-two", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "22px" });
  expect.soft(await style(page, ".bs-two .bs-card", ["padding-top", "padding-left", "border-radius", "box-shadow"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".bs-two .one-switch", ["width", "height", "background-color", "border-radius"])).toEqual({ width: "38px", height: "22px", "background-color": GREEN, "border-radius": "999px" });
  expect.soft(await style(page, ".bs-pct", ["max-width", "margin-top"])).toEqual({ "max-width": "280px", "margin-top": "14px" });
  expect.soft(await style(page, ".bs-two .bs-input", ["padding-top", "padding-left", "border-radius", "font-size"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "12px", "font-size": "14px" });
  await expect(page.locator(".bs-gsthead .one-badge")).toHaveText("Off");
  expect.soft(await style(page, ".bs-gstf", ["opacity", "column-gap", "margin-top"])).toEqual({ opacity: "0.55", "column-gap": "14px", "margin-top": "14px" });
  await expect(page.locator(".bs-info-t")).toHaveText("While GST is off");
  // receipt card and payment history
  await expect(page.locator(".bs-stack .bs-label")).toHaveText(["Legal name *", "Address *", "GSTIN printed on receipts", "Contact email *"]);
  expect.soft(await style(page, ".bs-stack", ["row-gap", "margin-top"])).toEqual({ "row-gap": "14px", "margin-top": "14px" });
  await expect(page.locator(".bs-hist.bs-th > div")).toHaveText(["Date", "Payer", "Type", "Price", "Charge 3%", "Total", "Receipt"]);
  const rows = page.locator(".bs-row.bs-hist");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator("> div")).toHaveText([/^\d{1,2} \w{3} 20\d\d$/, "Meena Ramesh", "Studying", "Rs 1000", "Rs 30", "Rs 1030", "None"]);
  await expect(rows.nth(1).locator("> div")).toHaveText([/^\d{1,2} \w{3} 20\d\d$/, "Arun K.", "Passed out, under 1 year", "Rs 2500", "Rs 75", "Rs 2575", "None"]);
  await page.screenshot({ path: "docs/shots/101-built.png", fullPage: true });
});

test("DSC-33 saving: a missing field is refused with the message; a good save shows Saved; GST fields wake up when GST is on", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.goto("/billing-settings");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".bs-state[role=alert] .bs-state-title")).toHaveText("Legal name is missing");
  await page.locator("#ln").fill("Touchmark Descience Pvt Ltd");
  await page.locator("#ad").fill("Chennai");
  await page.locator("#ce").fill("pay@example.test");
  await page.locator('input[name="studyingPrice"]').fill("1,200");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".bs-state[role=status] .bs-state-title")).toHaveText("Billing settings saved");
  await page.reload();
  await expect(page.locator('input[name="studyingPrice"]')).toHaveValue("1200");
  await expect(page.locator("#ln")).toHaveValue("Touchmark Descience Pvt Ltd");
  await expect(page.locator("#gstin")).toHaveAttribute("readonly", "");
  await page.locator("#gst").check();
  await expect(page.locator("#gstin")).not.toHaveAttribute("readonly", "");
  await expect(page.locator(".bs-gsthead .one-badge")).toHaveText("On");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator(".bs-state[role=alert] .bs-state-title")).toHaveText("GSTIN is needed when GST is on");
});
