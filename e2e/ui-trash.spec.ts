import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-27: the Super Admin Event trash page (board 38) at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-trash-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", BLUE = "rgb(21, 147, 195)";
const GREEN = "rgb(47, 138, 54)";
const BTN = { "font-size": "12.5px", "font-weight": "500", "letter-spacing": "0.25px", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };
const widths = (page: Page, sel: string) => page.evaluate((s) => Array.from(document.querySelector(s)!.children).map((e) => Math.round(e.getBoundingClientRect().width)), sel);

test("DSC-27 Event trash matches board 38 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/events/trash");
  await expect(page.getByRole("heading", { level: 1, name: "Event trash" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight", "letter-spacing"])).toEqual({ "font-size": "28px", "font-weight": "600", "letter-spacing": "-0.56px" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("Deleted upcoming events and disposable tests are stored with their history.");
  await expect(page.locator(".ops-pagehead .one-btn")).toHaveText("Refresh");
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["height", ...Object.keys(BTN), "background-color", "color", "border-top-color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".et-table", ["border-radius", "border-top-color", "overflow-x", "background-color"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden", "background-color": WHITE });
  await expect(page.locator(".et-th > div")).toHaveText(["Ep", "Event", "Deleted", ""]);
  expect.soft(await style(page, ".et-th", ["display", "column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color"])).toEqual({ display: "grid", "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG, "border-bottom-color": BORDER });
  const w = await widths(page, ".et-th");
  const fr = w[1]! / 2;
  expect([w[0]! / fr, w[2]! / fr, w[3]! / fr].map((n) => Math.round(n * 10) / 10)).toEqual([0.6, 1, 1.6]);
  expect.soft(await style(page, ".et-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "16px", "font-size": "13.5px", "border-bottom-color": BORDER });
  expect(await page.locator(".et-row").first().evaluate((e) => Math.round(e.getBoundingClientRect().height))).toBe(66);
  await expect(page.locator(".et-row").first().locator("> div")).toHaveText(["#22", "Sample draft event", "28 Nov", "RestoreDelete permanently"]);
  await expect(page.locator(".et-row").nth(1).locator("> div")).toHaveText(["#2", "Test event", "25 Nov", "RestoreDelete permanently"]);
  expect.soft(await style(page, ".et-row .one-btn-ghost", ["height", ...Object.keys(BTN), "background-color", "color", "border-top-color"])).toEqual({ height: "41px", ...BTN, "background-color": WHITE, color: INK, "border-top-color": BORDER });
  expect.soft(await style(page, ".et-row .one-btn-link", ["height", ...Object.keys(BTN), "color", "background-color", "border-top-color"])).toEqual({ height: "41px", ...BTN, color: BLUE, "background-color": "rgba(0, 0, 0, 0)", "border-top-color": "rgba(0, 0, 0, 0)" });
  expect.soft(await style(page, ".et-banner", ["margin-top", "column-gap", "padding-top", "padding-left", "border-radius", "border-top-color", "background-color"])).toEqual({ "margin-top": "16px", "column-gap": "12px", "padding-top": "12px", "padding-left": "14px", "border-radius": "14px", "border-top-color": "rgba(21, 147, 195, 0.2)", "background-color": "rgb(227, 243, 250)" });
  expect.soft(await style(page, ".et-banner-mark", ["width", "height", "border-radius", "background-color", "color", "font-size", "font-weight"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "background-color": BLUE, color: WHITE, "font-size": "13px", "font-weight": "700" });
  await expect(page.locator(".et-banner")).toContainText("iRestoring leaves the event inactiveRegistration stays closed and campaigns stay paused. Restore before reusing the episode number.");
  expect.soft(await style(page, ".et-banner-title", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".et-banner-text", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "18.85px", color: MUTED, "margin-top": "2px" });

  await page.getByRole("button", { name: "Delete permanently" }).first().click();
  await expect(page.locator(".et-purge-title")).toHaveText("Permanently delete this trashed event?");
  await expect(page.locator(".et-purge-sub")).toHaveText("Type DELETE PERMANENTLY to confirm. Trash is empty once everything is deleted.");
  expect.soft(await style(page, ".et-purge", ["margin-top", "max-width"])).toEqual({ "margin-top": "16px", "max-width": "520px" });
  expect.soft(await style(page, ".et-purge-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  expect.soft(await style(page, ".et-purge-title", ["font-size", "font-weight"])).toEqual({ "font-size": "16px", "font-weight": "600" });
  expect.soft(await style(page, ".et-purge-sub", ["font-size", "line-height", "color", "margin-top", "margin-bottom"])).toEqual({ "font-size": "13px", "line-height": "19.5px", color: MUTED, "margin-top": "6px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".et-input", ["border-top-width", "border-top-color", "border-radius", "padding-top", "padding-left", "font-size", "background-color"])).toEqual({ "border-top-width": "1px", "border-top-color": BORDER, "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", "background-color": WHITE });
  await expect(page.locator(".et-input")).toHaveAttribute("placeholder", "DELETE PERMANENTLY");
  expect.soft(await style(page, ".et-btns", ["margin-top", "column-gap"])).toEqual({ "margin-top": "12px", "column-gap": "10px" });
  await expect(page.locator(".et-btns .one-btn")).toHaveText(["Delete permanently", "Cancel"]);
  expect.soft(await style(page, ".et-btns .one-btn", ["height", ...Object.keys(BTN)])).toEqual({ height: "41px", ...BTN });
  await page.screenshot({ path: "docs/shots/38-built.png", fullPage: true });

  // The wrong words are refused; the right words remove the event from the list.
  await page.locator(".et-input").fill("nope");
  await page.locator(".et-btns").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator(".et-input")).toHaveValue("");
  await page.locator(".et-input").fill("DELETE PERMANENTLY");
  await page.locator(".et-btns").getByRole("button", { name: "Delete permanently" }).click();
  await expect(page.getByText("Permanently deleted. It can no longer be restored.")).toBeVisible();
});
