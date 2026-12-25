import { expect, test, type Page } from "@playwright/test";
import type { Map as MapLibreMap } from "maplibre-gl";

type TestWindow = Window & { __testMap__?: MapLibreMap };

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;

function collectUnexpectedBrowserFailures(page: Page) {
  const consoleMessages: string[] = [];
  const networkFailures: string[] = [];

  page.on("console", (message) => {
    if (message.type() !== "error" && message.type() !== "warning") return;
    const text = message.text();
    if (text.includes("GL Driver Message")) return;
    if (text.includes("Unable to load glyph range")) return;
    if (text.includes("Rendering codepoint locally instead")) return;
    if (text.includes("Failed to load resource")) return;
    consoleMessages.push(`${message.type()}: ${text}`);
  });
  page.on("pageerror", (error) =>
    consoleMessages.push(`PAGE ERROR: ${error.message}`),
  );
  page.on("requestfailed", (request) => {
    if (request.url().includes("/maps/fonts/")) return;
    networkFailures.push(`FAILED ${request.method()} ${request.url()}`);
  });
  page.on("response", (response) => {
    if (response.url().includes("/maps/fonts/")) return;
    if (response.status() >= 400) {
      networkFailures.push(
        `${response.status()} ${response.request().method()} ${response.url()}`,
      );
    }
  });

  return { consoleMessages, networkFailures };
}

for (const viewport of VIEWPORTS) {
  test(`Layers opens usable region controls at ${viewport.name} viewport`, async ({
    page,
  }) => {
    const failures = collectUnexpectedBrowserFailures(page);
    await page.setViewportSize(viewport);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !!(window as TestWindow).__testMap__, {
      timeout: 30_000,
    });

    const layersButton = page.getByRole("button", { name: "Layers" });
    const panel = page.getByRole("region", { name: "Map layers" });
    await expect(layersButton).toHaveAttribute("aria-expanded", "false");
    await expect(panel).toBeHidden();

    await layersButton.click();

    await expect(layersButton).toHaveAttribute("aria-expanded", "true");
    await expect(panel).toBeVisible();
    await expect(
      panel.getByRole("heading", { name: "Map layers" }),
    ).toBeVisible();

    const regionAreas = panel.getByRole("button", { name: "Region areas" });
    await expect(regionAreas).toHaveAttribute("aria-pressed", "true");
    await regionAreas.click();
    await expect(regionAreas).toHaveAttribute("aria-pressed", "false");
    await expect
      .poll(() =>
        page.evaluate(() =>
          (window as TestWindow).__testMap__?.getLayoutProperty(
            "region-polygon",
            "visibility",
          ),
        ),
      )
      .toBe("none");

    await page.screenshot({
      path: `test-results/layers-${viewport.name}-${test.info().project.name}.png`,
      fullPage: true,
    });

    expect(failures.consoleMessages).toEqual([]);
    expect(failures.networkFailures).toEqual([]);
  });
}
