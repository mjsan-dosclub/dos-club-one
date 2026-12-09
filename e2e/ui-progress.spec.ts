import { execSync } from "node:child_process";
import { expect, test, type Page } from "@playwright/test";
import { statePath } from "./util";

// DSC-40: My progress (canvas board 1, DC-253) at 1280px: copy, numbers from the 52 Fridays read model, computed styles, the empty state.
const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_test";
const fixtureOut = (fx: Record<string, string> = {}) => execSync("npx tsx e2e/ui-progress-fixture.ts", { env: { ...process.env, ...fx, DATABASE_URL: TEST_DB }, encoding: "utf8" });
const fixture = (fx: Record<string, string> = {}) => fixtureOut(fx).match(/TOKEN:(\S+)/)![1]!;
const signIn = (context: import("@playwright/test").BrowserContext, token: string) => context.addCookies([{ name: "dos_member_session", value: token, url: "http://localhost:3100" }]);
type Px = Record<string, string>;
const style = (page: Page, selector: string, props: string[], nth = 0): Promise<Px> =>
  page.evaluate(([sel, ps, i]) => {
    const el = document.querySelectorAll(sel as string)[i as number] as HTMLElement | undefined;
    if (!el) throw new Error(`no element ${sel}`);
    const cs = getComputedStyle(el);
    return Object.fromEntries((ps as string[]).map((p) => [p, cs.getPropertyValue(p)]));
  }, [selector, props, nth] as const);

const MUTED = "rgb(91, 111, 122)", INK = "rgb(16, 34, 43)"; // text-muted inside the student shell, and the heading colour

test("DSC-40 My progress matches board 1 at 1280px with the board's numbers", async ({ page, context }) => {
  await signIn(context, fixture());
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/progress");
  await expect(page.getByRole("heading", { level: 1, name: "My progress" })).toBeVisible();
  await expect(page.locator(".m-nav a")).toHaveText(["Home", "Events", "Certificates", "My progress", "Skills", "Hackathons", "Passport"]);
  await expect(page.locator(".fp-sub")).toContainText("52 Fridays with Open Source Fridays · Fx Progress College · your 52 weeks start");
  await expect(page.locator(".fp-asof")).toContainText("Policy friday-v1");

  const cards = page.locator(".fp-stats .one-card");
  await expect(cards).toHaveCount(4);
  await expect(cards.nth(0)).toContainText("LEVEL");
  await expect(cards.nth(0).locator(".fp-num")).toHaveText("2"); // 16 qualified x 50 XP = 800, level 1 + floor(800 / 500)
  await expect(cards.nth(0)).toContainText("800 XP");
  await expect(cards.nth(0)).toContainText("200 XP to level 3");
  await expect(cards.nth(1).locator(".fp-num")).toHaveText("16");
  await expect(cards.nth(1)).toContainText("of 20 held");
  await expect(cards.nth(1)).toContainText("Attended 18 · Certificates 16");
  await expect(cards.nth(2).locator(".fp-num")).toHaveText("3");
  await expect(cards.nth(2)).toContainText("Longest so far: 4 weeks");
  await expect(cards.nth(2)).toContainText("Missing a week never removes XP");
  await expect(cards.nth(3).locator(".fp-num")).toHaveText("80"); // Q 9/12, A 11/12, D 10/12 over the last 12 held: 100 x (0.45 + 0.1833 + 0.1667)
  await expect(cards.nth(3)).toContainText("Last 12 held Fridays");

  await expect(page.locator(".fp-fridays h2")).toHaveText("Your 52 Fridays");
  await expect(page.locator(".fp-fm")).toHaveText("20 held so far · 32 to come · 16 of 52 qualified (30.8%)");
  await expect(page.locator(".fp-weeks .fp-w")).toHaveCount(52);
  await expect(page.locator(".fp-weeks .fp-w-qualified")).toHaveCount(16);
  await expect(page.locator(".fp-weeks .fp-w-attended")).toHaveCount(2);
  await expect(page.locator(".fp-weeks .fp-w-missed")).toHaveCount(2);
  await expect(page.locator(".fp-weeks .fp-w-upcoming")).toHaveCount(32);
  await expect(page.locator(".fp-legend span")).toHaveText(["Qualified (certificate earned)", "Attended, not qualified", "Missed", "Upcoming"]);

  // computed styles (board 1 values); wait for the streamed page, not the loading copy
  await expect(page.locator(".fp-weeks")).toBeVisible();
  expect.soft(await style(page, ".fp-stats", ["column-gap", "grid-template-columns"])).toMatchObject({ "column-gap": "20px" });
  expect.soft(await style(page, ".fp-lab", ["font-size", "font-weight", "letter-spacing", "color"])).toMatchObject({ "font-size": "12px", "font-weight": "600", "letter-spacing": "1.44px", color: MUTED });
  expect.soft(await style(page, ".fp-num", ["font-size", "font-weight"])).toEqual({ "font-size": "44px", "font-weight": "700" });
  expect.soft(await style(page, ".fp-of", ["color"])).toEqual({ color: MUTED });
  expect.soft(await style(page, ".fp-bar", ["height", "border-radius", "margin-top"])).toEqual({ height: "10px", "border-radius": "999px", "margin-top": "16px" });
  expect.soft(await style(page, ".fp-note", ["font-size", "color"])).toEqual({ "font-size": "14px", color: MUTED });
  expect.soft(await style(page, ".fp-fh h2", ["font-size", "font-weight", "color"])).toEqual({ "font-size": "22px", "font-weight": "700", color: INK });
  expect.soft(await style(page, ".fp-weeks", ["column-gap", "row-gap", "margin-top"])).toEqual({ "column-gap": "8px", "row-gap": "8px", "margin-top": "20px" });
  expect.soft(await style(page, ".fp-weeks .fp-w", ["border-radius", "width", "height"])).toMatchObject({ "border-radius": "8px" });
  expect.soft(await style(page, ".fp-legend", ["column-gap", "margin-top", "font-size"])).toEqual({ "column-gap": "22px", "margin-top": "20px", "font-size": "14px" });
  expect.soft(await style(page, ".fp-fridays", ["padding-top", "padding-left"])).toEqual({ "padding-top": "26px", "padding-left": "26px" });
  // badges card (board 1): seventeen badges in three groups, the earned one in colour, the rest faded
  await expect(page.locator(".fpb-head h2")).toHaveText("Badges");
  await expect(page.locator(".fpb-head span")).toHaveText("2 earned · faded badges are still to earn");
  await expect(page.locator(".fpb h3")).toHaveText(["Learning badges", "Capability badges", "Community badges"]);
  await expect(page.locator(".fpb-t")).toHaveCount(18);
  await expect(page.locator(".fpb-t:not(.fpb-t-off)")).toHaveCount(2);
  await expect(page.locator(".fpb-t:not(.fpb-t-off)")).toContainText(["Welcome", "Emerging Learner"]);
  await expect(page.locator(".fpb-t").filter({ hasText: "Consistent Learner" })).toContainText("16 of 20 qualified");
  await expect(page.locator(".fpb-t").filter({ hasText: "7-Friday Streak" })).toContainText("4 of 7 in a row");
  await expect(page.locator(".fpb-t").filter({ hasText: "Curious Mind" })).toContainText("0 of 3 topic areas");
  await expect(page.locator(".fpb-next")).toContainText("4 more qualified sessions earn Consistent Learner.");
  expect.soft(await style(page, ".fpb", ["padding-top", "row-gap"])).toEqual({ "padding-top": "26px", "row-gap": "26px" });
  expect.soft(await style(page, ".fpb-head h2", ["font-size", "font-weight"])).toEqual({ "font-size": "22px", "font-weight": "700" });
  expect.soft(await style(page, ".fpb h3", ["font-size", "font-weight"])).toEqual({ "font-size": "17px", "font-weight": "700" });
  expect.soft(await style(page, ".fpb-row", ["column-gap", "row-gap", "margin-top"])).toEqual({ "column-gap": "10px", "row-gap": "18px", "margin-top": "14px" });
  expect.soft(await style(page, ".fpb-t", ["width", "row-gap"])).toEqual({ width: "132px", "row-gap": "6px" });
  expect.soft(await style(page, ".fpb-n", ["font-size", "font-weight"])).toEqual({ "font-size": "14px", "font-weight": "600" });
  expect.soft(await style(page, ".fpb-x", ["font-size", "color"])).toEqual({ "font-size": "12px", color: MUTED });
  expect.soft(await style(page, ".bi-capability", ["width", "height", "border-top-width", "border-radius"])).toEqual({ width: "58px", height: "58px", "border-top-width": "3px", "border-radius": "16px" });
  expect.soft(await style(page, ".bi-community", ["border-radius"])).toEqual({ "border-radius": "999px" });
  expect.soft(await style(page, ".fpb-t-off", ["opacity"])).toEqual({ opacity: "0.5" });
  await page.screenshot({ path: "docs/shots/progress-built.png", fullPage: true });
});

test("DSC-41 a student with no held Friday sees the empty state and no false numbers", async ({ page, context }) => {
  await signIn(context, fixture({ FX_EMPTY: "1" }));
  await page.goto("/progress");
  await expect(page.getByText("Your first Friday session is still to come.")).toHaveText("Your first Friday session is still to come. Your numbers appear here after it.");
  await expect(page.locator(".fp-stats .one-card").nth(3).locator(".fp-num")).toHaveText("–");
  await expect(page.locator(".fp-stats .one-card").nth(3)).toContainText("no sessions held yet");
  await expect(page.locator(".fp-weeks .fp-w-upcoming")).toHaveCount(52);
});

// DSC-42: the Super Admin gives and removes a hand-given badge on the student page (DC-259), with a reason and no browser dialogs.
test.describe("DSC-42 Super Admin Badges section", () => {
  test.use({ storageState: statePath("SUPER_ADMIN") });
  test("DSC-42 gives, needs a reason, blocks Lead until Chapter, and removes", async ({ page }) => {
    const id = fixtureOut().match(/MEMBER:(\S+)/)![1]!;
    await page.goto(`/members/${id}`);
    const card = page.locator(".ops-badges");
    await expect(card.locator("h2")).toHaveText("Badges");
    await expect(card.locator(".ops-badge-row")).toHaveCount(4);
    await expect(card.locator(".ops-badge-row").nth(3)).toContainText("Give Chapter Ambassador first");
    const row = card.locator(".ops-badge-row").nth(2); // Chapter Ambassador
    await row.getByRole("button", { name: "Give" }).click();
    await row.getByRole("button", { name: "Give badge" }).click();
    await expect(row.getByRole("alert")).toContainText("short reason");
    await row.getByLabel(/Reason/).fill("Leads the Fx Progress College chapter");
    await row.getByRole("button", { name: "Give badge" }).click();
    await expect(row).toContainText("Given on");
    await expect(card.locator(".ops-badge-row").nth(3).getByRole("button", { name: "Give" })).toBeVisible();
    await expect(row.getByRole("button", { name: "Remove" })).toBeVisible();
    expect.soft(await style(page, ".ops-badges-h", ["font-size", "font-weight"])).toEqual({ "font-size": "18px", "font-weight": "700" });
    expect.soft(await style(page, ".ops-badge-row", ["padding-top", "column-gap"], 2)).toEqual({ "padding-top": "14px", "column-gap": "16px" });
  });
});
