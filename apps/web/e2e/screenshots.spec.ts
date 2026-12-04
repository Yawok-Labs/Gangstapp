import { test } from "@playwright/test";

import { DESKTOP_VIEWPORTS, MOBILE_VIEWPORT } from "./viewports";

/**
 * Captures the landing at every target resolution for visual comparison with
 * docs/design/reference/landing-desktop.png. Animations are frozen so captures
 * are stable. Output: apps/web/screenshots/*.png (git-ignored).
 */
test.describe("landing screenshots", () => {
  test.use({ reducedMotion: "reduce" });

  for (const viewport of [...DESKTOP_VIEWPORTS, MOBILE_VIEWPORT]) {
    test(viewport.name, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: `screenshots/${viewport.name}.png`,
        fullPage: viewport === MOBILE_VIEWPORT,
      });
    });
  }
});
