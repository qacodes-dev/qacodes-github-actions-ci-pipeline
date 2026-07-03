import { test, expect } from "@playwright/test";
import { standardUser } from "./support/credentials";

/**
 * Add-to-cart flow: log in, add an item, and confirm the cart badge updates and
 * the item appears in the cart.
 */
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-test=username]").fill(standardUser.username);
  await page.locator("[data-test=password]").fill(standardUser.password);
  await page.locator("[data-test=login-button]").click();
  await expect(page).toHaveURL(/inventory\.html/);
});

test("add to cart updates the badge and cart contents", async ({ page }) => {
  await page.locator("[data-test=add-to-cart-sauce-labs-backpack]").click();

  const badge = page.locator(".shopping_cart_badge");
  await expect(badge).toHaveText("1");

  await page.locator(".shopping_cart_link").click();
  await expect(page).toHaveURL(/cart\.html/);
  await expect(page.locator(".cart_item")).toHaveCount(1);
  await expect(page.locator(".inventory_item_name")).toHaveText(
    "Sauce Labs Backpack",
  );
});
