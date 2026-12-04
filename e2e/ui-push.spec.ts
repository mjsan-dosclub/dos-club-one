import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-24: the Super Admin Push notifications page (board 36) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-push-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-24 Push notifications matches board 36 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/push");
  await expect(page.getByRole("heading", { level: 1, name: "Push notifications" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Send a custom push notification and review the history.");

  expect.soft(await style(page, ".ps-stats", ["display", "column-gap", "margin-bottom"])).toEqual({ display: "grid", "column-gap": "14px", "margin-bottom": "16px" });
  await expect(page.locator(".ps-stat .one-eyebrow")).toHaveText(["Subscribers", "Welcome messages sent", "Mobile devices"]);
  expect.soft(await style(page, ".ps-stat", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  expect.soft(await style(page, ".ps-stat .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".ps-num", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "30px", "font-weight": "600", "margin-top": "2px" });

  expect.soft(await style(page, ".ps-grid", ["display", "column-gap"])).toEqual({ display: "grid", "column-gap": "20px" });
  expect.soft(await style(page, ".ps-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  await expect(page.locator(".ps-title")).toHaveText(["Send custom push notification", "Notification history"]);
  expect.soft(await style(page, ".ps-title", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".ps-form", ["row-gap", "margin-top"])).toEqual({ "row-gap": "14px", "margin-top": "12px" });
  await expect(page.locator(".ps-label")).toHaveText(["Notification title *", "Message body *", "Target URL optional"]);
  expect.soft(await style(page, ".ps-label", ["font-size", "font-weight", "margin-bottom"])).toEqual({ "font-size": "13px", "font-weight": "600", "margin-bottom": "6px" });
  expect.soft(await style(page, ".ps-req", ["color"])).toEqual({ color: "rgb(192, 57, 43)" });
  expect.soft(await style(page, ".ps-opt", ["color", "font-weight"])).toEqual({ color: MUTED, "font-weight": "400" });
  expect.soft(await style(page, ".ps-input", ["border-top-width", "border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "border-top-width": "1px", "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": WHITE });
  await expect(page.locator("#push-title")).toHaveAttribute("placeholder", "e.g. EP 21 starts in 30 minutes");
  await expect(page.locator("#push-body")).toHaveAttribute("placeholder", "Notification message body...");
  await expect(page.locator("#push-url")).toHaveAttribute("placeholder", "e.g. / or https://example.com");
  await expect(page.locator(".ps-count")).toHaveText("0 of 120");
  expect.soft(await style(page, ".ps-count", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "12px", color: MUTED, "margin-top": "5px" });
  expect.soft(await style(page, ".ps-warn", ["column-gap", "padding-top", "padding-left", "border-radius", "border-top-color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "14px", "border-radius": "14px", "border-top-color": "rgba(183, 121, 31, 0.2)", "background-color": "rgb(251, 241, 221)" });
  expect.soft(await style(page, ".ps-warn-mark", ["width", "height", "border-radius", "background-color", "color", "font-size", "font-weight"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "background-color": "rgb(183, 121, 31)", color: WHITE, "font-size": "13px", "font-weight": "700" });
  expect.soft(await style(page, ".ps-warn-title", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".ps-warn-text", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "18.85px", color: MUTED, "margin-top": "2px" });
  await expect(page.locator(".ps-warn")).toContainText("Check before sendingPush cannot be recalled. Silent episodes stay silent unless you send this by hand.");
  await expect(page.locator(".ps-form .one-btn")).toHaveText("Send notification");
  expect(await widths(page, ".ps-form").then((w) => w[w.length - 1]! >= 400)).toBe(true);
  expect.soft(await style(page, ".ps-form .one-btn", ["height", ...Object.keys(BTN)])).toEqual({ height: "41px", ...BTN });

  expect.soft(await style(page, ".ps-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  await expect(page.locator(".ps-th > div")).toHaveText(["Title", "Type", "Sent"]);
  expect.soft(await style(page, ".ps-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  const w = await widths(page, ".ps-th");
  expect(Math.round((w[0]! / w[1]!) * 10) / 10).toBe(2);
  expect(Math.abs(w[1]! - w[2]!)).toBeLessThanOrEqual(1);
  expect.soft(await style(page, ".ps-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await expect(page.locator(".ps-row").first().locator("> div")).toHaveText(["EP 20 starts now", "Automated", "27 Nov, 6:59 PM"]);
  await expect(page.locator(".ps-row").nth(1).locator("> div")).toHaveText(["EP 20 in 30 minutes", "Automated", "27 Nov, 6:30 PM"]);
  await expect(page.locator(".ps-row").nth(2).locator("> div")).toHaveText(["EP 21 announced", "Manual", "20 Nov, 5:00 PM"]);
  await page.screenshot({ path: "docs/shots/36-built.png", fullPage: true });

  // The counter follows the typing and the form sends only a valid notification.
  await page.locator("#push-body").fill("Hello");
  await expect(page.locator(".ps-count")).toHaveText("5 of 120");
  await page.getByRole("button", { name: "Send notification" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  // Empty history shows the board's empty state.
  await page.goto("/push?search=zzzzzz");
  await expect(page.locator(".ps-empty")).toHaveText("No push notifications sent yet.");
});
