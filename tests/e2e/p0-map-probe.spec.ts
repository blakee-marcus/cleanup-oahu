import { test } from "@playwright/test";

test("probe map constructor error", async ({ page }) => {
  const errors: string[] = [];
  const failed: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" || msg.type() === "warning")
      errors.push(`${msg.type()}: ${msg.text()}`);
  });
  page.on("pageerror", (err) => errors.push(`PAGE ERROR: ${err.message}`));
  page.on("requestfailed", (req) =>
    failed.push(`FAILED ${req.method()} ${req.url()}`),
  );
  page.on("response", (res) => {
    if (res.status() >= 400)
      failed.push(`${res.status()} ${res.request().method()} ${res.url()}`);
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(10000);

  const report = await page.evaluate(() => {
    const mapError = document.querySelector('[role="alert"]');
    const canvas = document.querySelector("canvas");
    return {
      mapErrorText: mapError ? mapError.textContent?.trim() : null,
      canvasCount: document.querySelectorAll("canvas").length,
      bodyText: document.body.innerText?.slice(0, 200),
    };
  });

  console.log("=== MAP CONSTRUCTOR PROBE ===");
  console.log(JSON.stringify(report, null, 1));
  console.log("=== CONSOLE ERRORS ===");
  console.log(JSON.stringify(errors, null, 1));
  console.log("=== FAILED REQUESTS ===");
  console.log(JSON.stringify(failed, null, 1));
  await page.screenshot({
    path: "test-results/p0-map-probe.png",
    fullPage: true,
  });
});
