import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-32: Super Admin Renewal reviews (board 100) at 1280px, and the approve / not approved flow.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = () => execSync("npx tsx e2e/ui-reviews-fixture.ts", { env: { ...process.env, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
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

test("DSC-32 Renewal reviews matches board 100 at 1280px; the student ID card is shown only to Super Admin", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/renewal-reviews");
  await expect(page.getByRole("heading", { level: 1, name: "Renewal reviews" })).toBeVisible();
  expect.soft(await style(page, ".ops-pagehead h1", ["font-size", "font-weight"])).toEqual({ "font-size": "28px", "font-weight": "600" });
  await expect(page.locator(".ops-pagehead .one-sub")).toHaveText("ID cards from students who are studying for a master's or another degree. They can pay only after approval.");
  await expect(page.locator(".rv-chip")).toHaveText(["Pending 2", "Approved 1", "Not approved 1", "All 4"]);
  expect.soft(await style(page, ".rv-chip-on", ["font-size", "font-weight", "padding-top", "padding-left", "border-radius", "color", "background-color"])).toEqual({ "font-size": "13px", "font-weight": "600", "padding-top": "8px", "padding-left": "14px", "border-radius": "999px", color: GREEN, "background-color": "rgb(230, 243, 231)" });
  expect.soft(await style(page, ".rv-search-in", ["font-size", "padding-top", "padding-left", "border-radius", "min-width", "border-top-color"])).toEqual({ "font-size": "13.5px", "padding-top": "10px", "padding-left": "16px", "border-radius": "999px", "min-width": "260px", "border-top-color": BORDER });
  expect.soft(await style(page, ".rv-grid", ["column-gap"])).toEqual({ "column-gap": "22px" });
  expect.soft(await style(page, ".rv-table", ["border-radius", "border-top-color", "background-color", "overflow-x"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "background-color": WHITE, "overflow-x": "hidden" });
  await expect(page.locator(".rv-th > div")).toHaveText(["Student", "Claim", "Sent", "Status", "Action"]);
  expect.soft(await style(page, ".rv-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "text-transform", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", "text-transform": "uppercase", color: MUTED, "background-color": BG });
  expect.soft(await style(page, ".rv-row", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "border-bottom-color": BORDER });
  expect.soft(await style(page, ".rv-name", ["font-weight"])).toEqual({ "font-weight": "700" });
  expect.soft(await style(page, ".rv-mail", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  const rows = page.locator(".rv-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0).locator("> div")).toHaveText(["Meena Ramesh" + "meena.r@rv.example.test", "Master's", /^\d{1,2} \w{3}$/, "Pending", "Review"]);
  expect.soft(await style(page, ".rv-row .one-btn", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  await expect(page.locator(".rv-foot")).toContainText("Showing 2 of 2");
  // panel
  expect.soft(await style(page, ".rv-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px" });
  await expect(page.locator(".rv-panel-title")).toHaveText("Review Meena Ramesh");
  expect.soft(await style(page, ".rv-panel-title", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "600" });
  expect.soft(await style(page, ".rv-img", ["height", "border-radius", "margin-top", "background-color"])).toEqual({ height: "170px", "border-radius": "12px", "margin-top": "12px", "background-color": "rgb(234, 240, 243)" });
  expect.soft(await style(page, ".rv-line", ["padding-top", "font-size", "border-top-color", "column-gap"])).toEqual({ "padding-top": "10px", "font-size": "13.5px", "border-top-color": BORDER, "column-gap": "12px" });
  await expect(page.locator(".rv-line")).toHaveText(["ClaimMaster's", "Name on profileMeena Ramesh", /^Sent\d{1,2} \w{3} 20\d\d$/]);
  expect.soft(await style(page, ".rv-note", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "12.5px", "line-height": "18.75px", color: MUTED, "margin-top": "10px" });
  await expect(page.locator(".rv-note")).toHaveText("Approving lets the student pay Rs 1000. Both actions are logged and the student is emailed. The ID card is kept until the membership expires.");
  await expect(page.locator("#rv-reason")).toHaveAttribute("placeholder", "Required when not approved");
  expect.soft(await style(page, ".rv-btns", ["margin-top", "column-gap", "justify-content"])).toEqual({ "margin-top": "8px", "column-gap": "10px", "justify-content": "flex-end" });
  await page.screenshot({ path: "docs/shots/100-built.png", fullPage: true });
  // the image route is Super Admin only
  expect((await page.request.get(`/renewal-reviews/${(await page.locator(".rv-img").getAttribute("src"))!.split("/")[2]}/card`)).headers()["content-type"]).toBe("image/jpeg");
  await context.clearCookies();
  const anon = await page.request.get("/renewal-reviews/00000000-0000-4000-8000-000000000000/card", { maxRedirects: 0 });
  expect([301, 302, 307, 401]).toContain(anon.status()); // sent to sign in, never the image
});

test("DSC-32 Not approved needs a reason; approving and refusing move the row and the counts; View shows a decided claim", async ({ page, context }) => {
  await context.addCookies([{ name: "dos_session", value: fixture(), url: "http://localhost:3100" }]);
  await page.goto("/renewal-reviews");
  await page.getByRole("button", { name: "Not approved", exact: true }).click();
  await expect(page.locator(".one-error")).toHaveText("Write the reason the student will see");
  await page.locator("#rv-reason").fill("The card is not readable");
  await page.getByRole("button", { name: "Not approved", exact: true }).click();
  await expect(page.locator(".rv-chip").first()).toHaveText("Pending 1");
  await expect(page.locator(".rv-chip")).toHaveText(["Pending 1", "Approved 1", "Not approved 2", "All 4"]);
  await expect(page.locator(".rv-panel-title")).toHaveText("Review Arun K.");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.locator(".rv-chip").first()).toHaveText("Pending 0");
  await expect(page.locator(".rv-chip")).toHaveText(["Pending 0", "Approved 2", "Not approved 2", "All 4"]);
  await expect(page.locator(".rv-state-title")).toHaveText("No ID cards waiting");
  await page.getByRole("link", { name: "Not approved 2" }).click();
  await page.locator(".rv-row", { hasText: "Sana M." }).getByRole("link", { name: "View" }).click();
  await expect(page.locator(".rv-panel-title")).toHaveText("Student Sana M.");
  await expect(page.locator(".rv-line").last()).toHaveText("ReasonThe card is blurred");
});
