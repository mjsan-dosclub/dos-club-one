import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { generate } from "otplib";
import { expect, type Locator, type Page } from "@playwright/test";

export type Role = "SUPER_ADMIN" | "ADMIN" | "VIEWER";
export const creds = () => JSON.parse(readFileSync("e2e/.auth/creds.json", "utf8")) as Record<Role, { email: string; password: string }>;
const SECRETS = "e2e/.auth/totp.json";
export const secrets = (): Partial<Record<Role, string>> => (existsSync(SECRETS) ? JSON.parse(readFileSync(SECRETS, "utf8")) : {});
export function saveSecret(role: Role, secret: string) {
  writeFileSync(SECRETS, JSON.stringify({ ...secrets(), [role]: secret }));
}
export const statePath = (role: Role) => `e2e/.auth/${role}.json`;

/**
 * Returns a code from a 30-second step that hasn't been used yet. The server rejects a code
 * reused within its step (AUTH-06 replay protection), so tests wait for the next step when needed.
 * Used steps are shared across Playwright workers via a file.
 */
const USED = "e2e/.auth/used-steps.json";
export async function freshCode(secret: string) {
  for (;;) {
    const used: Record<string, number> = existsSync(USED) ? JSON.parse(readFileSync(USED, "utf8")) : {};
    const now = Date.now() / 1000;
    const step = Math.floor(now / 30);
    const left = 30 - (now % 30);
    if (step > (used[secret] ?? -1) && left > 4) {
      writeFileSync(USED, JSON.stringify({ ...used, [secret]: step }));
      return generate({ secret, epoch: Math.floor(now) });
    }
    await new Promise((r) => setTimeout(r, (left + 0.5) * 1000));
  }
}

/**
 * Password step of the admin sign-in. The sign-in pages are /ops/sign-in (Super Admin allow-list of real addresses only)
 * and /college/sign-in; the fixture admins are on neither, so the e2e posts the same request the form sends, without a portal,
 * which is the path the server still serves for non-college roles. The browser then follows the page the server names
 * (/enrol-2fa on first sign-in, /login/totp afterwards), so the two-step pages are still driven through the UI.
 */
export async function passwordStep(page: Page, role: Role) {
  const c = creds()[role];
  const origin = new URL(page.url() === "about:blank" ? (process.env.E2E_ORIGIN ?? "http://localhost:3100") : page.url()).origin;
  const res = await page.request.post(`${origin}/api/auth/login`, { data: { email: c.email, password: c.password }, headers: { origin } });
  expect(res.status(), "password step").toBe(200);
  const { next } = (await res.json()) as { next: string };
  await page.goto(next);
}

export async function enrolViaUi(page: Page, role: Role) {
  await passwordStep(page, role);
  await expect(page).toHaveURL(/\/enrol-2fa$/);
  const key = await manualKey(page);
  expect(key).toMatch(/^[A-Z2-7]{16,}$/);
  saveSecret(role, key);
  await page.getByLabel("Enter the 6-digit code to confirm").fill(await freshCode(key));
  await page.getByRole("button", { name: "Confirm and continue" }).click();
  await expect(page.getByTestId("recovery-codes").locator("li")).toHaveCount(10);
  await page.getByLabel("I have saved these codes").check();
  await page.getByRole("button", { name: "Finish" }).click();
  await expect(page).toHaveURL(/\/(chapters)?$/); // Super Admin lands on Chapters, the others on the home page
}

/** The authenticator key loads after the page renders (shows "…" first); wait for the real Base32 key. */
export async function manualKey(page: Page) {
  const el = page.getByTestId("manual-key");
  await expect(el).toHaveText(/^[A-Z2-7 ]{16,}$/, { timeout: 15_000 });
  return (await el.textContent())!.replace(/\s/g, "");
}

/**
 * Pick from the searchable dropdown (UX-4), the way a person does: open it, type, click the option.
 * `pick.label` searches then clicks the exact option text; `pick.text` clicks the first option containing it;
 * `pick.index` is the nth option in the list (optional fields list their empty choice first); `pick.value` matches the option's value.
 */
export async function choose(scope: Page | Locator, label: string, pick: { label?: string; text?: string; index?: number; value?: string }, exact = false) {
  const trigger = scope.getByLabel(label, { exact });
  await trigger.click();
  const panel = trigger.locator("xpath=..").locator(".ss-panel");
  await expect(panel).toBeVisible();
  if (pick.label !== undefined) {
    await panel.getByRole("combobox", { name: "Search options" }).fill(pick.label);
    await panel.getByRole("option", { name: pick.label, exact: true }).click();
  } else if (pick.text !== undefined) {
    await panel.getByRole("combobox", { name: "Search options" }).fill(pick.text);
    await panel.getByRole("option").filter({ hasText: pick.text }).first().click();
  } else if (pick.value !== undefined) await panel.locator(`[role=option][data-value="${pick.value}"]`).click();
  else await panel.getByRole("option").nth(pick.index ?? 0).click();
  await expect(panel).toBeHidden();
}
