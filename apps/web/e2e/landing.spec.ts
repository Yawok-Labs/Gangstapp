import { expect, test, type Page } from "@playwright/test";

import { DESKTOP_VIEWPORTS, MOBILE_VIEWPORT } from "./viewports";

const PANELS = ["navigation", "hero", "racing", "collection", "ticker"] as const;

function locators(page: Page) {
  return {
    navigation: page.getByRole("banner"),
    hero: page.getByRole("heading", { level: 1 }),
    racing: page.getByRole("region", { name: "Racing Room" }),
    collection: page.getByRole("region", { name: "The Agent Collection" }),
    ticker: page.getByRole("region", { name: "Live race and family updates" }),
  };
}

test.describe("desktop stage", () => {
  for (const viewport of DESKTOP_VIEWPORTS) {
    test(`fits ${viewport.width}×${viewport.height} without scroll or clipping`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.goto("/");

      const overflow = await page.evaluate(() => ({
        x: document.documentElement.scrollWidth - window.innerWidth,
        y: document.documentElement.scrollHeight - window.innerHeight,
      }));
      expect(overflow.y, "vertical scroll").toBeLessThanOrEqual(0);
      expect(overflow.x, "horizontal scroll").toBeLessThanOrEqual(0);

      const blocks = locators(page);
      for (const name of PANELS) {
        const box = await blocks[name].boundingBox();
        expect(box, `${name} is rendered`).not.toBeNull();
        if (!box) continue;
        expect(box.x, `${name} left edge`).toBeGreaterThanOrEqual(-1);
        expect(box.y, `${name} top edge`).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width, `${name} right edge`).toBeLessThanOrEqual(viewport.width + 1);
        expect(box.y + box.height, `${name} bottom edge`).toBeLessThanOrEqual(viewport.height + 1);
      }
    });
  }

  test("panels do not overlap the hero or each other", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.goto("/");
    const { hero, racing, collection } = locators(page);
    const [h, r, c] = await Promise.all([
      hero.boundingBox(),
      racing.boundingBox(),
      collection.boundingBox(),
    ]);
    expect(h && r && c).toBeTruthy();
    if (!h || !r || !c) return;
    expect(h.x + h.width).toBeLessThan(r.x);
    expect(r.y + r.height).toBeLessThan(c.y);
  });
});

test.describe("racing room", () => {
  test("picking a runner and chips works with mouse and keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.goto("/");

    const racing = page.getByRole("region", { name: "Racing Room" });
    await expect(page.getByRole("button", { name: "Pick #3 – 9/2" })).toBeVisible();
    await racing.locator("label", { hasText: "Silk Tie" }).click();
    await expect(page.getByRole("button", { name: "Pick #2 – 3/1" })).toBeVisible();

    await page.getByRole("radio", { name: /Silk Tie/ }).press("ArrowDown");
    await expect(page.getByRole("button", { name: "Pick #3 – 9/2" })).toBeVisible();

    await page.getByRole("radio", { name: "100 demo points" }).check({ force: true });
    await expect(page.getByRole("radio", { name: "100 demo points" })).toBeChecked();
    await expect(page.getByText("Simulated · no real money")).toBeVisible();
  });

  test("countdown ticks", async ({ page }) => {
    await page.goto("/");
    const timer = page.getByRole("timer");
    await expect(timer).toHaveText("04:12");
    await expect(timer).not.toHaveText("04:12", { timeout: 3000 });
  });
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: MOBILE_VIEWPORT.width, height: MOBILE_VIEWPORT.height } });

  test("stacks sections vertically in reading order and scrolls", async ({ page }) => {
    await page.goto("/");

    const blocks = locators(page);
    const tops: number[] = [];
    for (const name of PANELS) {
      const box = await blocks[name].boundingBox();
      expect(box, `${name} is rendered`).not.toBeNull();
      tops.push(box?.y ?? -1);
    }
    expect(tops).toEqual([...tops].sort((a, b) => a - b));

    const scrollable = await page.evaluate(
      () => document.documentElement.scrollHeight > window.innerHeight,
    );
    expect(scrollable).toBe(true);

    const overflowX = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowX).toBeLessThanOrEqual(0);
  });

  test("hamburger menu reveals the navigation", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav).toBeHidden();

    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(nav).toBeVisible();
    await expect(page.getByRole("button", { name: "Connect Wallet" })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
  });
});

test.describe("accessibility basics", () => {
  test("has one h1, labelled regions and alt text for every illustration", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Place your picks.Join the Agents.",
    );

    const unnamedImages = await page
      .locator('[role="img"]:not([aria-label]), img:not([alt])')
      .count();
    expect(unnamedImages).toBe(0);
  });

  test("ticker stops moving under reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const animation = await page
      .getByRole("region", { name: "Live race and family updates" })
      .locator("div > div")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animation).toBe("none");
  });
});
