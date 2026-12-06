import { expect, test } from "@playwright/test";
import { statePath } from "./util";

test.use({ storageState: statePath("ADMIN") });

test.describe("Upload page is closed (E2E)", () => {
  test("UPL-CLOSED the upload page goes back to the Students list (DC-217)", async ({ page }) => {
    await page.goto("/students/upload");
    await expect(page).toHaveURL(/\/students$/);
  });
});
