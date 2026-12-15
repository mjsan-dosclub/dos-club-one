import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSP-01: the built Passport against board 86 and DESIGN-SPEC (computed styles at 1280px), plus the screenshot for docs/shots.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";

function fixture() {
  const out = execSync("npx tsx e2e/ui-passport-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" });
  return out.match(/TOKEN:(\S+)/)![1]!;
}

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

test("DSP-01 Passport matches board 86 and DESIGN-SPEC at 1280px", async ({ page, context }) => {
  const token = fixture();
  await context.addCookies([{ name: "dos_member_session", value: token, url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/passport");
  await expect(page.getByRole("heading", { level: 1, name: "Passport" })).toBeVisible();

  // page and title block
  expect.soft(await style(page, "main", ["padding-top", "padding-right", "padding-bottom", "padding-left"])).toEqual({ "padding-top": "28px", "padding-right": "40px", "padding-bottom": "28px", "padding-left": "40px" });
  expect.soft(await style(page, "main h1", ["font-size", "font-weight", "letter-spacing", "margin-top", "color"])).toEqual({ "font-size": "32px", "font-weight": "600", "letter-spacing": "-0.8px", "margin-top": "0px", color: INK });
  expect.soft(await style(page, ".pp-sub", ["font-size", "color", "margin-top"])).toEqual({ "font-size": "13px", color: MUTED, "margin-top": "6px" });
  expect.soft(await style(page, ".pp-btns", ["column-gap"])).toEqual({ "column-gap": "10px" });

  // header and chapter bar
  expect.soft(await style(page, ".one-app-header", ["padding-top", "padding-left"])).toEqual({ "padding-top": "12px", "padding-left": "40px" });
  expect.soft(await style(page, ".one-app-header .one-brand img", ["height"])).toEqual({ height: "30px" });
  expect.soft(await style(page, ".m-nav a", ["padding-top", "padding-left", "font-size", "font-weight", "border-radius"])).toEqual({ "padding-top": "8px", "padding-left": "14px", "font-size": "13px", "font-weight": "500", "border-radius": "999px" });
  expect.soft(await style(page, ".m-chapter", ["padding-top", "padding-left", "font-size", "color"])).toEqual({ "padding-top": "9px", "padding-left": "40px", "font-size": "12.5px", color: MUTED });

  // buttons: disabled (profile incomplete), secondary, primary
  const btn = ["font-size", "font-weight", "letter-spacing", "border-radius", "padding-left", "padding-right", "height"];
  const disabled = await style(page, ".pp-btns button", [...btn, "background-color", "color", "border-top-color", "cursor"]);
  expect.soft(disabled).toMatchObject({ "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-left": "20px", "padding-right": "20px", "background-color": "rgb(238, 242, 244)", color: "rgb(107, 123, 132)", "border-top-color": BORDER, cursor: "not-allowed" });
  expect(Number.parseFloat(disabled.height!)).toBeGreaterThanOrEqual(38);
  expect.soft(await style(page, ".pp-btns a", ["background-color", "color", "border-top-color", "font-size"])).toEqual({ "background-color": "rgb(255, 255, 255)", color: INK, "border-top-color": BORDER, "font-size": "12.5px" });
  expect.soft(await style(page, ".pp-step a.one-btn", ["background-color", "color", "border-top-color", "font-size", "letter-spacing"])).toEqual({ "background-color": GREEN, color: "rgb(255, 255, 255)", "border-top-color": GREEN, "font-size": "12.5px", "letter-spacing": "normal" });

  // cards, pills, identity
  expect.soft(await style(page, "section[aria-label=Identity]", ["padding-top", "padding-left", "border-top-width", "border-top-color", "border-radius", "background-color", "box-shadow"])).toEqual({ "padding-top": "22px", "padding-left": "22px", "border-top-width": "1px", "border-top-color": BORDER, "border-radius": "18px", "background-color": "rgb(255, 255, 255)", "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  expect.soft(await style(page, ".pp-id", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".pp-name", ["font-size", "font-weight"])).toEqual({ "font-size": "22px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-meta .one-badge", ["font-size", "letter-spacing", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "11px", "letter-spacing": "0.33px", "padding-top": "4px", "padding-left": "10px", "border-radius": "999px", color: GREEN, "background-color": "rgb(230, 243, 231)" });
  expect.soft(await style(page, ".pp-qr", ["width", "padding-top", "border-radius"])).toEqual({ width: "96px", "padding-top": "6px", "border-radius": "8px" });

  // counters
  expect.soft(await style(page, ".pp-counters", ["column-gap", "margin-top"])).toEqual({ "column-gap": "14px", "margin-top": "16px" });
  expect.soft(await style(page, ".pp-tile", ["padding-top", "border-radius"])).toEqual({ "padding-top": "18px", "border-radius": "18px" });
  expect.soft(await style(page, ".pp-n", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-tile b", ["font-size", "font-weight", "margin-top"])).toEqual({ "font-size": "13.5px", "font-weight": "600", "margin-top": "2px" });

  // columns, section headings, tables
  expect.soft(await style(page, ".pp-cols", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".pp-h", ["margin-top", "margin-bottom"])).toEqual({ "margin-top": "22px", "margin-bottom": "10px" });
  expect.soft(await style(page, ".pp-h h2", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-h span", ["font-size", "color"])).toEqual({ "font-size": "12.5px", color: MUTED });
  expect.soft(await style(page, ".pp-tbl", ["padding-top", "overflow-x", "border-radius"])).toEqual({ "padding-top": "0px", "overflow-x": "hidden", "border-radius": "18px" });
  expect.soft(await style(page, ".pp-tr.pp-th", ["padding-top", "padding-left", "background-color", "column-gap", "border-bottom-color"])).toEqual({ "padding-top": "12px", "padding-left": "18px", "background-color": "rgb(244, 247, 249)", "column-gap": "12px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".pp-th div", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED });
  expect.soft((await style(page, ".pp-th div", ["font-family"]))["font-family"]).toMatch(/manrope/i);
  const row = await style(page, ".pp-tr:not(.pp-th)", ["padding-top", "padding-left", "column-gap", "font-size", "align-items", "border-bottom-color"]);
  expect(row).toEqual({ "padding-top": "12px", "padding-left": "18px", "column-gap": "12px", "font-size": "13.5px", "align-items": "center", "border-bottom-color": BORDER });

  // side column and switches
  expect.soft(await style(page, ".pp-side", ["row-gap", "margin-top"])).toEqual({ "row-gap": "16px", "margin-top": "22px" });
  expect.soft(await style(page, ".pp-side .one-card", ["padding-top"])).toEqual({ "padding-top": "22px" });
  expect.soft(await style(page, ".pp-side .one-eyebrow", ["font-size", "letter-spacing", "text-transform", "color"])).toEqual({ "font-size": "11px", "letter-spacing": "1.1px", "text-transform": "uppercase", color: MUTED });
  expect.soft(await style(page, ".pp-row", ["padding-top", "padding-bottom", "border-top-color"])).toEqual({ "padding-top": "10px", "padding-bottom": "10px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pp-row b", ["font-size", "font-weight"])).toEqual({ "font-size": "13.5px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-row .pp-val", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".one-switch", ["width", "height", "border-radius", "background-color"])).toEqual({ width: "38px", height: "22px", "border-radius": "999px", "background-color": "rgb(201, 214, 221)" });
  expect.soft(await style(page, ".pp-li", ["font-size", "padding-top", "column-gap", "border-top-color"])).toEqual({ "font-size": "13px", "padding-top": "8px", "column-gap": "8px", "border-top-color": BORDER });
  expect.soft(await style(page, ".pp-x", ["color", "font-weight"])).toEqual({ color: "rgb(192, 57, 43)", "font-weight": "700" });
  expect.soft(await style(page, ".pp-tick", ["color", "font-weight"])).toEqual({ color: GREEN, "font-weight": "700" });

  // checklist card
  expect.soft(await style(page, ".pp-big h2", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-big", ["margin-top", "margin-bottom"])).toEqual({ "margin-top": "30px", "margin-bottom": "12px" });
  expect.soft(await style(page, ".pp-check", ["max-width", "padding-top"])).toEqual({ "max-width": "760px", "padding-top": "24px" });
  expect.soft(await style(page, ".pp-check-head h3", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "600" });
  expect.soft(await style(page, ".pp-bar", ["height", "border-radius", "background-color", "margin-top", "margin-bottom"])).toEqual({ height: "8px", "border-radius": "8px", "background-color": "rgb(234, 240, 243)", "margin-top": "16px", "margin-bottom": "8px" });
  expect.soft(await style(page, ".pp-bar i", ["height", "background-color"])).toEqual({ height: "8px", "background-color": GREEN });
  expect.soft(await style(page, ".pp-step", ["padding-top", "font-size", "border-top-color", "justify-content"])).toEqual({ "padding-top": "11px", "font-size": "13.5px", "border-top-color": BORDER, "justify-content": "space-between" });
  expect.soft(await style(page, ".pp-c:not(.pp-on)", ["width", "height", "border-radius", "border-top-width", "border-top-color"])).toEqual({ width: "20px", height: "20px", "border-radius": "50%", "border-top-width": "1px", "border-top-color": "rgb(184, 199, 207)" }) // 1.5px is drawn as 1px at 1x, as on the board;
  expect.soft(await style(page, ".pp-c.pp-on", ["background-color"])).toEqual({ "background-color": GREEN });

  // content the board shows
  await expect(page.getByText("DOSCLUB-PASS-", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("2 of 5 done")).toBeVisible();
  await expect(page.getByText("Only sessions with a certificate")).toBeVisible();
  await page.screenshot({ path: "docs/shots/86-built.png", fullPage: true });
});
