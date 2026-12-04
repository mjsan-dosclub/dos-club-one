import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSNA-01: the built Super Admin Notifications page and bell panel against boards 77 and 78 (the boards win, DC-129), at 1280px.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const token = () => execSync("npx tsx e2e/ui-admin-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const MUTED = "rgb(91, 111, 122)";
const BORDER = "rgb(220, 229, 234)";
const BLUE = "rgb(21, 147, 195)";
const UNREAD = "rgb(242, 249, 253)";
const SHADOW = "rgba(16, 34, 43, 0.18) 0px 18px 48px 0px";

test("DSNA-01 Super Admin Notifications and bell match boards 77 and 78 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });

  // ---- board 78: bell panel ----
  await page.goto("/hackathons");
  await page.getByRole("button", { name: /Notifications, \d+ unread/ }).click();
  await expect(page.getByRole("dialog", { name: "Notifications" })).toBeVisible();
  await expect(page.locator(".ops-bell-item").first()).toBeVisible();
  expect.soft(await style(page, ".ops-bell-pop", ["width", "border-radius", "box-shadow", "top", "right"])).toEqual({ width: "430px", "border-radius": "18px", "box-shadow": SHADOW, top: "46px", right: "-72px" });
  expect.soft(await style(page, ".ops-bell-head", ["padding-top", "padding-left", "padding-bottom"])).toEqual({ "padding-top": "16px", "padding-left": "18px", "padding-bottom": "10px" });
  expect.soft(await style(page, ".ops-bell-head b", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".ops-bell-head button", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "13px", "font-weight": "600", color: BLUE });
  expect.soft(await style(page, ".ops-bell-tabs", ["column-gap", "padding-left", "padding-bottom"])).toEqual({ "column-gap": "6px", "padding-left": "18px", "padding-bottom": "12px" });
  expect.soft(await style(page, ".ops-bell-tabs button.on", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color"])).toMatchObject({ "padding-top": "7px", "padding-left": "14px", "border-radius": "999px", "font-size": "13px", "font-weight": "600", color: "rgb(47, 138, 54)", "background-color": "rgb(230, 243, 231)" });
  expect.soft(await style(page, ".ops-bell-item.unread", ["padding-top", "padding-left", "column-gap", "background-color", "border-bottom-color"])).toEqual({ "padding-top": "14px", "padding-left": "18px", "column-gap": "12px", "background-color": UNREAD, "border-bottom-color": BORDER });
  expect.soft(await style(page, ".ops-dot", ["width", "height", "margin-top", "background-color"])).toEqual({ width: "9px", height: "9px", "margin-top": "6px", "background-color": BLUE });
  expect.soft(await style(page, ".ops-bell-item b", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "14px", "font-weight": "600", "margin-top": "6px" });
  expect.soft(await style(page, ".ops-bell-item .one-muted", ["font-size", "line-height", "margin-top", "color"])).toEqual({ "font-size": "13px", "line-height": "18.85px", "margin-top": "2px", color: MUTED });
  expect.soft(await style(page, ".ops-bell-meta", ["font-size", "column-gap", "color"])).toEqual({ "font-size": "12px", "column-gap": "8px", color: MUTED });
  expect.soft(await style(page, ".ops-bell-foot", ["padding-top", "padding-left", "background-color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "background-color": "rgb(244, 247, 249)" });
  await page.screenshot({ path: "docs/shots/78-built.png" });
  await page.keyboard.press("Escape");

  // ---- board 77: Notifications page ----
  await page.goto("/inbox");
  await expect(page.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead", ["margin-bottom", "align-items", "justify-content"])).toEqual({ "margin-bottom": "18px", "align-items": "flex-end", "justify-content": "space-between" });
  expect.soft(await style(page, ".ops-pagehead .one-btn", ["font-size", "border-radius", "background-color"])).toMatchObject({ "font-size": "12.5px", "border-radius": "999px", "background-color": "rgb(255, 255, 255)" });
  expect.soft(await style(page, ".m-pills.hk-pills", ["column-gap", "margin-bottom"])).toMatchObject({ "column-gap": "8px", "margin-bottom": "14px" });
  expect.soft(await style(page, ".inbox-filters", ["padding-top", "padding-left", "column-gap", "align-items", "margin-bottom", "margin-top", "border-radius"])).toEqual({ "padding-top": "18px", "padding-left": "18px", "column-gap": "12px", "align-items": "end", "margin-bottom": "16px", "margin-top": "0px", "border-radius": "18px" });
  expect.soft(await style(page, ".inbox-filters label", ["font-size", "font-weight", "row-gap"])).toMatchObject({ "font-size": "13px", "font-weight": "600" });
  expect.soft(await style(page, ".inbox-filters .one-input", ["border-radius", "padding-top", "padding-left", "font-size", "color"])).toEqual({ "border-radius": "12px", "padding-top": "12px", "padding-left": "14px", "font-size": "14px", color: MUTED });
  expect.soft(await style(page, ".inbox-two", ["column-gap", "align-items"])).toMatchObject({ "column-gap": "20px", "align-items": "start" });
  expect.soft(await style(page, ".inbox-card", ["padding-top", "border-radius", "overflow-x", "box-shadow"])).toEqual({ "padding-top": "0px", "border-radius": "18px", "overflow-x": "hidden", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".inbox-group", ["padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color", "border-bottom-color", "margin-top"])).toEqual({ "padding-top": "10px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED, "background-color": "rgb(244, 247, 249)", "border-bottom-color": BORDER, "margin-top": "0px" });
  expect.soft(await style(page, ".inbox-row.unread", ["padding-top", "padding-left", "column-gap", "align-items", "background-color", "border-bottom-color", "margin-bottom"])).toEqual({ "padding-top": "14px", "padding-left": "18px", "column-gap": "12px", "align-items": "flex-start", "background-color": UNREAD, "border-bottom-color": BORDER, "margin-bottom": "0px" });
  expect.soft(await style(page, ".inbox-row b", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "14px", "font-weight": "600", "margin-top": "6px" });
  expect.soft(await style(page, ".inbox-row .one-muted", ["font-size", "line-height", "margin-top"])).toEqual({ "font-size": "13px", "line-height": "18.85px", "margin-top": "2px" });
  await page.screenshot({ path: "docs/shots/77-built.png", fullPage: true });
});
