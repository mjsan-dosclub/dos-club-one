import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";

// DSC-34: the student's Billing page (board 99) at 1280px, the Billing tab for members who joined on their own only, and the receipt.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixture = (fx: Record<string, string> = {}) => execSync("npx tsx e2e/ui-renew-fixture.ts", { env: { ...process.env, ...fx, DATABASE_URL: TEST_DB }, encoding: "utf8" }).match(/TOKEN:(\S+)/)![1]!;
const signIn = (context: import("@playwright/test").BrowserContext, token: string) => context.addCookies([{ name: "dos_member_session", value: token, url: "http://localhost:3100" }]);
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const INK = "rgb(16, 34, 43)", MUTED = "rgb(91, 111, 122)", BORDER = "rgb(220, 229, 234)", BG = "rgb(244, 247, 249)", WHITE = "rgb(255, 255, 255)", GREEN = "rgb(47, 138, 54)";
const BTN = { "font-size": "12.5px", "font-weight": "600", "letter-spacing": "normal", "border-radius": "999px", "padding-top": "11px", "padding-left": "20px" };

test("DSC-34 Billing matches board 99 at 1280px; the receipt downloads for a paid row only", async ({ page, context }) => {
  await signIn(context, fixture({ FX_LEFT: "20", FX_CLAIM: "approved", FX_HISTORY: "1" }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/billing");
  await expect(page.getByRole("heading", { level: 1, name: "Billing" })).toBeVisible();
  await expect(page.locator(".m-nav a")).toHaveText(["Home", "Events", "Certificates", "My progress", "Skills", "Hackathons", "Passport", "Billing"]);
  expect.soft(await style(page, "h1.m-h1-lg", ["font-size", "font-weight"])).toEqual({ "font-size": "32px", "font-weight": "600" });
  await expect(page.locator("p.bl-sub")).toHaveText("Your individual membership. This page is shown only to members who joined on their own.");
  expect.soft(await style(page, ".bl-grid", ["column-gap", "margin-top"])).toEqual({ "column-gap": "22px", "margin-top": "20px" });
  expect.soft(await style(page, ".bl-card", ["padding-top", "padding-left", "border-radius", "border-top-color", "box-shadow", "background-color"])).toEqual({ "padding-top": "24px", "padding-left": "24px", "border-radius": "18px", "border-top-color": BORDER, "box-shadow": "rgba(16, 34, 43, 0.05) 0px 8px 24px 0px", "background-color": WHITE });
  await expect(page.locator(".bl-title")).toHaveText("DOS Club individual, 52 weeks");
  expect.soft(await style(page, ".bl-title", ["font-size", "font-weight"])).toEqual({ "font-size": "20px", "font-weight": "600" });
  await expect(page.locator(".bl-head .one-badge")).toHaveText("Active");
  await expect(page.locator(".bl-row > span:first-child")).toHaveText(["Term", "Renewal due", /^Renewal price on \d{1,2} \w{3,4} 20\d\d$/, "Payment gateway charge", "Student ID card"]);
  await expect(page.locator(".bl-row").nth(2)).toHaveText(/^Renewal price on \d{1,2} \w{3,4} 20\d\dRs 1000, without GST$/);
  await expect(page.locator(".bl-row").nth(3)).toHaveText("Payment gateway charge3% of the price, added on the payment page");
  await expect(page.locator(".bl-row").nth(4)).toHaveText(/^Student ID cardApproved on \d{1,2} \w{3,4} 20\d\d$/);
  expect.soft(await style(page, ".bl-row", ["padding-top", "font-size", "border-top-color", "column-gap"])).toEqual({ "padding-top": "10px", "font-size": "13.5px", "border-top-color": BORDER, "column-gap": "12px" });
  expect.soft(await style(page, ".bl-row > span:last-child", ["font-weight"])).toEqual({ "font-weight": "500" });
  expect.soft(await style(page, ".bl-btns .one-btn", ["height", ...Object.keys(BTN), "background-color", "color"])).toEqual({ height: "41px", ...BTN, "background-color": GREEN, color: WHITE });
  await expect(page.locator(".bl-note")).toHaveText("Renew opens 30 days before the due date.");
  expect.soft(await style(page, ".bl-note", ["font-size", "line-height", "color", "margin-top"])).toEqual({ "font-size": "12.5px", "line-height": "18.75px", color: MUTED, "margin-top": "10px" });
  // table
  expect.soft(await style(page, ".bl-table", ["border-radius", "border-top-color", "overflow-x"])).toEqual({ "border-radius": "16px", "border-top-color": BORDER, "overflow-x": "hidden" });
  expect.soft(await style(page, ".bl-tt", ["font-size", "font-weight", "padding-top", "padding-left", "padding-bottom"])).toEqual({ "font-size": "17px", "font-weight": "600", "padding-top": "18px", "padding-left": "18px", "padding-bottom": "12px" });
  await expect(page.locator(".bl-th > div")).toHaveText(["Date", "What for", "Price", "Status", "Receipt"]);
  expect.soft(await style(page, ".bl-th", ["column-gap", "padding-top", "padding-left", "font-size", "letter-spacing", "color", "background-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "11px", "letter-spacing": "0.88px", color: MUTED, "background-color": BG });
  const rows = page.locator(".bl-hrow");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0).locator("> div")).toHaveText([/^\d{1,2} \w{3} 20\d\d$/, "Renewal, 52 weeks", "Rs 1000", "Paid", "Receipt"]);
  await expect(rows.nth(1).locator("> div")).toHaveText([/^\d{1,2} \w{3} 20\d\d$/, "Renewal, 52 weeks", "Rs 1000", "Pending", "None"]);
  await expect(rows.nth(2).locator("> div")).toHaveText([/^\d{1,2} \w{3} 20\d\d$/, "Renewal, 52 weeks", "Rs 1000", "Failed", "None"]);
  expect.soft(await style(page, ".bl-hrow", ["column-gap", "padding-top", "padding-left", "font-size", "border-bottom-color"])).toEqual({ "column-gap": "12px", "padding-top": "12px", "padding-left": "18px", "font-size": "13.5px", "border-bottom-color": BORDER });
  await page.screenshot({ path: "docs/shots/99-built.png", fullPage: true });
  // the receipt: a PDF for the paid row, refused for anyone else's or an unpaid one
  const link = await rows.nth(0).getByRole("link", { name: "Receipt" }).getAttribute("href");
  const pdf = await page.request.get(link!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  expect((await pdf.body()).subarray(0, 4).toString()).toBe("%PDF");
  expect((await page.request.get("/billing/receipt/00000000-0000-4000-8000-000000000000")).status()).toBe(404);
});

test("DSC-34 renewal not open yet shows the opening date; a college member has no Billing tab and the page sends them Home", async ({ page, context }) => {
  await signIn(context, fixture({ FX_LEFT: "100" }));
  await page.goto("/billing");
  await expect(page.locator(".bl-state-title")).toHaveText(/^Renewal opens on \d{1,2} \w{3} 20\d\d$/);
  await expect(page.locator(".bl-block .bl-sub")).toHaveText("30 days before the due date.");
  await expect(page.getByRole("button", { name: "Renew now" })).toBeDisabled();
  await expect(page.locator(".bl-hrow")).toHaveCount(0);
  await expect(page.locator(".bl-foot").first()).toHaveText("No payments yet. Your renewals appear here.");
  await context.clearCookies();
  await signIn(context, fixture({ FX_LEFT: "100", FX_COLLEGE: "1" }));
  await page.goto("/home");
  await expect(page.locator(".m-nav a")).toHaveText(["Home", "Events", "Certificates", "My progress", "Skills", "Hackathons", "Passport"]);
  await page.goto("/billing");
  await expect(page).toHaveURL(/\/home$/);
  expect((await page.request.get("/billing/receipt/00000000-0000-4000-8000-000000000000")).status()).toBe(403);
});
