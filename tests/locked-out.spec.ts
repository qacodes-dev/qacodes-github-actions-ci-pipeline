import { test, expect } from "@playwright/test";
import { lockedOutUser } from "./support/credentials";

/**
 * Negative path: a locked-out account is rejected with a clear error and never
 * reaches the inventory page.
 */
test("locked-out user is blocked with an error message", async ({ page }) => {
  await page.goto("/");

  await page.locator("[data-test=username]").fill(lockedOutUser.username);
  await page.locator("[data-test=password]").fill(lockedOutUser.password);
  await page.locator("[data-test=login-button]").click();

  await expect(page.locator("[data-test=error]")).toContainText(
    "Sorry, this user has been locked out",
  );
  await expect(page).not.toHaveURL(/inventory\.html/);
});
