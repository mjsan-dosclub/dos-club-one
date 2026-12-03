import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSH-03: the built Super Admin Member reports and Interest master against boards 75 and 76 (the boards win, DC-129), at 1280px.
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

const INK = "rgb(16, 34, 43)";
const MUTED = "rgb(91, 111, 122)";
const BORDER = "rgb(220, 229, 234)";
const GREEN = "rgb(47, 138, 54)";
const WASH = "rgb(230, 243, 231)";
const HEAD = { "padding-top": "12px", "padding-left": "16px", "column-gap": "12px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": "rgb(244, 247, 249)" };

test("DSH-03 Super Admin Member reports and Interest master match boards 75 and 76 at 1280px", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: token(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });

  // ---- board 75: reports ----
  await page.goto("/hackathons/reports");
  await expect(page.getByRole("heading", { level: 1, name: "Member reports" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead", ["margin-bottom"])).toEqual({ "margin-bottom": "18px" });
  expect.soft(await style(page, ".rep-info", ["padding-top", "padding-left", "border-radius", "column-gap", "margin-bottom"])).toEqual({ "padding-top": "12px", "padding-left": "14px", "border-radius": "14px", "column-gap": "12px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".rep-info-i", ["width", "height", "border-radius", "font-size", "font-weight"])).toEqual({ width: "22px", height: "22px", "border-radius": "50%", "font-size": "13px", "font-weight": "700" });
  expect.soft(await style(page, ".rep-two", ["column-gap", "align-items"])).toMatchObject({ "column-gap": "20px", "align-items": "start" });
  expect.soft(await style(page, ".rep-list", ["padding-top", "border-radius", "overflow-x"])).toEqual({ "padding-top": "0px", "border-radius": "18px", "overflow-x": "hidden" });
  expect.soft(await style(page, ".rep-head", Object.keys(HEAD))).toEqual(HEAD);
  expect.soft(await style(page, ".rep-row.rep-head", ["column-gap"])).toEqual({ "column-gap": "12px" });
  await page.screenshot({ path: "docs/shots/75-built.png", fullPage: true });

  // ---- board 76: interest master ----
  await page.goto("/hackathons/interests");
  await expect(page.getByRole("heading", { level: 1, name: "Interest master" })).toBeVisible();
  expect.soft(await style(page, ".m-pills", ["column-gap", "margin-bottom"])).toMatchObject({ "column-gap": "8px", "margin-bottom": "16px" });
  expect.soft(await style(page, ".m-pills a:not(.m-pill-on)", ["padding-top", "padding-left", "border-radius", "font-size", "font-weight", "color", "background-color", "border-top-color"])).toEqual({ "padding-top": "9px", "padding-left": "16px", "border-radius": "999px", "font-size": "13px", "font-weight": "500", color: INK, "background-color": "rgb(255, 255, 255)", "border-top-color": BORDER });
  expect.soft(await style(page, ".m-pill-on", ["font-weight", "color", "background-color", "border-top-color"])).toEqual({ "font-weight": "600", color: GREEN, "background-color": WASH, "border-top-color": "color(srgb 0.184314 0.541176 0.211765 / 0.4)" }); // #2F8A36 at 40%, as the board
  expect.soft(await style(page, ".zing-two", ["column-gap", "align-items"])).toMatchObject({ "column-gap": "20px", "align-items": "start" });
  await page.screenshot({ path: "docs/shots/76-built.png", fullPage: true });
});
