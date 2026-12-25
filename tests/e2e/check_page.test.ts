import { test, expect } from "@playwright/test";

test("check page", async ({ page }) => {
  await page.goto("/");
  await page.waitForTimeout(3000);

  // Check everything
  const zMapExists = (await page.locator(".z-map").count()) > 0;
  const canvasCount = await page.locator("canvas").count();
  const loadingText = await page.locator("text=Loading map").count();
  const hasError = (await page.locator(".map-error").count()) > 0;
  const roleAlert = await page.locator('[role="alert"]').count();

  console.log(".z-map exists:", zMapExists);
  console.log("Canvas count:", canvasCount);
  console.log("Loading text count:", loadingText);
  console.log("Has map error:", hasError);
  console.log("Role alert count:", roleAlert);

  // Get the .z-map computed style
  const zMapStyle = await page.evaluate(() => {
    const el = document.querySelector(".z-map");
    if (!el) return "not found";
    return {
      position: window.getComputedStyle(el).position,
      height: window.getComputedStyle(el).height,
      width: window.getComputedStyle(el).width,
    };
  });
  console.log(".z-map style:", zMapStyle);

  // Check if there's a canvas anywhere after a delay
  await page.waitForTimeout(2000);
  const canvasCount2 = await page.locator("canvas").count();
  console.log("Canvas count (after 2s):", canvasCount2);
});
