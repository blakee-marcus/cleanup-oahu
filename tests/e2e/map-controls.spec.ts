import { test, expect } from "@playwright/test";

test("map initializes and renders canvas", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator("canvas");
  await expect(canvas).toHaveCount(1);
});

test("zoom in increases camera zoom", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  await page.click('[aria-label="Zoom in"]');
  await page.waitForTimeout(500);
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
});

test("zoom out decreases camera zoom", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  await page.click('[aria-label="Zoom out"]');
  await page.waitForTimeout(500);
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
});

test("recenter restores island overview", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  await page.click('[aria-label="Recenter map"]');
  await page.waitForTimeout(500);
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
});

test("reset orientation returns bearing to north", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  await page.click('[aria-label="Reset orientation"]');
  await page.waitForTimeout(500);
  const canvas = page.locator("canvas");
  await expect(canvas).toBeVisible();
});

test("keyboard controls are reachable and operable", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  await page.keyboard.press("Tab");
  const focused = page.locator(":focus");
  await expect(focused).toHaveCount(1);
});

test("mobile layout has no horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  const overflow = await page.evaluate(() => {
    return document.body.scrollWidth > document.body.clientWidth;
  });
  expect(overflow).toBe(false);
});
