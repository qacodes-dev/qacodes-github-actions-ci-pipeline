import { test, expect } from "@playwright/test";
import { standardUser } from "./support/credentials";

/**
 * Login happy path.
 *
 * Tagged @critical: the fail-on-regression gate blocks a merge if this breaks.
 * The tag is asserted from the test TITLE, which the JUnit reporter preserves,
 * so scripts/check-regression.mjs can find it across matrix legs.
 */
test("@critical login happy path lands on the inventory page", async ({
  page,
}) => {
  await page.goto("/");

  await page.locator("[data-test=username]").fill(standardUser.username);
  await page.locator("[data-test=password]").fill(standardUser.password);
  await page.locator("[data-test=login-button]").click();

  await expect(page).toHaveURL(/inventory\.html/);
  await expect(page.locator(".title")).toHaveText("Products");
  await expect(page.locator(".inventory_item")).not.toHaveCount(0);
});
