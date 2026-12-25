import { test, expect, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "laptop", width: 1280, height: 800 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
] as const;

async function runVerification(
  page: Page,
  viewportName: string,
  theme: string,
) {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning") {
      const text = msg.text();
      if (text.includes("GL Driver Message")) return;
      if (text.includes("Unable to load glyph range")) return;
      if (text.includes("Rendering codepoint locally instead")) return;
      // Font glyph 404s: no font bundle is checked into the repo; MapLibre
      // falls back to local rendering. These are expected/benign and are
      // already tracked (and filtered) at the network level via `failed`.
      if (text.includes("Failed to load resource")) return;
      errors.push(`${msg.type()}: ${text}`);
    }
  });
  page.on("pageerror", (err) => errors.push(`PAGE ERROR: ${err.message}`));
  page.on("requestfailed", (req) => {
    if (req.url().includes("/maps/fonts/")) return;
    failed.push(`FAILED ${req.method()} ${req.url()}`);
  });
  page.on("response", (res) => {
    if (res.url().includes("/maps/fonts/")) return;
    if (res.status() >= 400)
      failed.push(`${res.status()} ${res.request().method()} ${res.url()}`);
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas", { state: "visible", timeout: 30000 });

  // Let vector tiles load.
  await page
    .waitForResponse(
      (res) =>
        res.url().includes("tiles.openfreemap.org") && res.status() === 200,
      { timeout: 30000 },
    )
    .catch(() => {});
  await page.waitForTimeout(1500);

  const report = await page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    const container = document.querySelector(".z-map");
    const cs = (el: Element | null) =>
      el ? window.getComputedStyle(el) : null;
    const attribution = document.querySelector(".maplibregl-ctrl-attrib");
    const acs = attribution ? window.getComputedStyle(attribution) : null;
    const gl = canvas
      ? canvas.getContext("webgl2") || canvas.getContext("webgl")
      : null;
    return {
      canvasCount: document.querySelectorAll("canvas").length,
      canvas: canvas ? { width: canvas.width, height: canvas.height } : null,
      webglContext: !!gl,
      container: container
        ? {
            height: cs(container)!.height,
            width: cs(container)!.width,
            position: cs(container)!.position,
          }
        : null,
      attribution: {
        text: attribution ? attribution.textContent?.trim() : null,
        display: acs?.display,
        whiteSpace: acs?.whiteSpace,
      },
      controlCounts: {
        zoomIn: document.querySelectorAll('[aria-label="Zoom in"]').length,
        theme: document.querySelectorAll('[aria-label^="Theme:"]').length,
      },
      categoryLabels: Array.from(
        document.querySelectorAll(".category-toggle"),
      ).map((b) => b.textContent?.trim() ?? ""),
      regionBox: document
        .querySelector('[aria-label="Region controls"]')
        ?.getBoundingClientRect(),
      navRailBox: document
        .querySelector("nav.navigation-rail")
        ?.getBoundingClientRect(),
      zoomBox: document
        .querySelector('[aria-label="Zoom in"]')
        ?.getBoundingClientRect(),
    };
  });

  // Theme switch: canvas element (and its WebGL context) must stay stable —
  // no WebGL remount — when switching day <-> night.
  let themeStable = false;
  let webglAfter: boolean | null = null;
  const themeControl = page.locator('[aria-label^="Theme:"]');
  if ((await themeControl.count()) === 1) {
    await page.locator("canvas").evaluate((canvas) => {
      canvas.dataset.e2eIdentity = "theme-stability";
    });
    const glBefore = await page.evaluate(() => {
      const c = document.querySelector("canvas") as HTMLCanvasElement | null;
      return !!c?.getContext("webgl2") || !!c?.getContext("webgl");
    });
    await themeControl.click({ force: true });
    await page.waitForTimeout(1500);
    const sameCanvas =
      (await page
        .locator('canvas[data-e2e-identity="theme-stability"]')
        .count()) === 1;
    webglAfter = await page.evaluate(() => {
      const c = document.querySelector("canvas") as HTMLCanvasElement | null;
      return !!c?.getContext("webgl2") || !!c?.getContext("webgl");
    });
    themeStable = sameCanvas && glBefore === true && webglAfter === true;
  }

  await page.screenshot({
    path: `test-results/p0-verify-${viewportName}-${theme}.png`,
    fullPage: true,
  });

  const final = {
    viewport: viewportName,
    theme,
    ...report,
    webglAfter,
    themeStable,
    errors,
    failed,
  };

  console.log(`=== VERIFICATION ${viewportName} ${theme} ===`);
  console.log(JSON.stringify(final, null, 1));

  expect(errors).toEqual([]);
  expect(failed).toEqual([]);
  expect(report.canvasCount).toBeGreaterThan(0);
  expect(report.canvas?.width).toBeGreaterThan(0);
  expect(report.canvas?.height).toBeGreaterThan(0);
  expect(report.webglContext).toBe(true);
  expect(report.attribution.text).toContain("OpenFreeMap");
  expect(report.controlCounts.zoomIn).toBe(1);
  expect(report.controlCounts.theme).toBe(1);
  expect(report.categoryLabels.every((l) => l.length > 1)).toBe(true);
  expect(themeStable).toBe(true);
}

for (const vp of VIEWPORTS) {
  for (const theme of ["auto", "night"]) {
    test(`verification ${vp.name} ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      if (theme === "night") {
        await page.addInitScript(() => {
          window.localStorage.setItem("cleanup-oahu:map-theme", "night");
        });
      }
      await runVerification(page, vp.name, theme);
    });
  }
}
