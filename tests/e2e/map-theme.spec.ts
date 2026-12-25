import { test, expect, type Page } from "@playwright/test";
const CANVAS = "canvas";
const THEME_CONTROL = '[aria-label^="Theme:"]';

async function waitForMapReady(page: Page) {
  await page.waitForSelector(CANVAS, { state: "visible" });
  await expect(
    page.locator('[role="status"][aria-label="Preparing geographic data"]'),
  ).toBeHidden({ timeout: 30000 });
}

test.describe("map theme", () => {
  test("theme control is present and operable", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector(CANVAS, { state: "visible" });
    await expect(page.locator(THEME_CONTROL)).toBeVisible();
    await page.locator(THEME_CONTROL).click();
    // Theme control cycles without error.
    await expect(page.locator(THEME_CONTROL)).toBeVisible();
  });

  test("theme preference persists in localStorage", async ({ page }) => {
    await page.goto("/");
    await page.waitForSelector(CANVAS, { state: "visible" });
    // Cycle to "day" and verify persistence.
    await page.locator(THEME_CONTROL).click();
    await page.waitForTimeout(300);
    const stored = await page.evaluate(() =>
      window.localStorage.getItem("cleanup-oahu:map-theme"),
    );
    expect(stored).toBe("day");
    // Reload and verify preference is restored.
    await page.reload();
    await page.waitForSelector(CANVAS, { state: "visible" });
    const restored = await page.evaluate(() =>
      window.localStorage.getItem("cleanup-oahu:map-theme"),
    );
    expect(restored).toBe("day");
  });

  test("theme change applies paint properties without recreating the map", async ({
    page,
  }) => {
    await page.goto("/");
    await waitForMapReady(page);
    // Get initial paint property.
    const initialOcean = await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const map = (window as any).__testMap__;
      if (!map) return null;
      return map.getPaintProperty("background", "background-color");
    });
    expect(initialOcean).not.toBeNull();
    // Cycle theme and verify canvas identity is preserved.
    const canvasBefore = await page.locator(CANVAS).evaluate((c) => c);
    await page.locator(THEME_CONTROL).click();
    await page.waitForTimeout(1000);
    const canvasAfter = await page.locator(CANVAS).evaluate((c) => c);
    expect(canvasAfter).toBe(canvasBefore);
    // Verify paint property changed (theme control always cycles to a
    // different preference, so the resolved theme must differ from initial
    // unless auto already matches the explicit target — in that case a
    // second cycle guarantees a different theme).
    const secondOcean = await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const map = (window as any).__testMap__;
      if (!map) return null;
      return map.getPaintProperty("background", "background-color");
    });
    if (secondOcean === initialOcean) {
      // Auto may already match the cycled-to theme; cycle once more.
      await page.locator(THEME_CONTROL).click();
      await page.waitForTimeout(1000);
      const thirdOcean = await page.evaluate(() => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const map = (window as any).__testMap__;
        if (!map) return null;
        return map.getPaintProperty("background", "background-color");
      });
      expect(thirdOcean).not.toBe(initialOcean);
    } else {
      expect(secondOcean).not.toBe(initialOcean);
    }
  });

  test("camera state is preserved across theme changes", async ({ page }) => {
    await page.goto("/");
    await waitForMapReady(page);
    const cameraBefore = await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const map = (window as any).__testMap__;
      if (!map) return null;
      const c = map.getCenter();
      return { lon: c.lng, lat: c.lat, zoom: map.getZoom() };
    });

    await page.locator(THEME_CONTROL).click();
    await page.waitForTimeout(300);
    const cameraAfter = await page.evaluate(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const map = (window as any).__testMap__;
      if (!map) return null;
      const c = map.getCenter();
      return { lon: c.lng, lat: c.lat, zoom: map.getZoom() };
    });
    // Camera should be approximately preserved (pixel rounding causes
    // tiny floating-point differences across theme changes).
    const TOLERANCE = 0.01;
    expect(Math.abs(cameraAfter!.lon - cameraBefore!.lon)).toBeLessThan(
      TOLERANCE,
    );
    expect(Math.abs(cameraAfter!.lat - cameraBefore!.lat)).toBeLessThan(
      TOLERANCE,
    );
    expect(Math.abs(cameraAfter!.zoom - cameraBefore!.zoom)).toBeLessThan(
      TOLERANCE,
    );
  });

  test("theme renders correctly on mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.waitForSelector(CANVAS, { state: "visible" });
    await expect(page.locator(THEME_CONTROL)).toBeVisible();
    await page.locator(THEME_CONTROL).click();
    await page.waitForTimeout(300);
    await expect(page.locator(THEME_CONTROL)).toBeVisible();
  });
});
