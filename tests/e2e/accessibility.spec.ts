import { test, expect } from "@playwright/test";
import { AxeBuilder } from "@axe-core/playwright";

test("accessibility: no serious or critical violations", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector("canvas", { state: "visible" });
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (v: any) => v.impact === "serious" || v.impact === "critical",
  );
  expect(serious).toEqual([]);
});
