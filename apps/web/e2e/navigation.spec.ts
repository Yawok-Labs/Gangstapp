import { expect, test } from "@playwright/test";

const SECTIONS = [
  { link: "Collection", path: "/collection", heading: "Agent Collection" },
  { link: "Racing Room", path: "/racing", heading: "Racing Room" },
  { link: "Reports", path: "/reports", heading: "Reports" },
  { link: "Developers", path: "/developers", heading: "Developers" },
] as const;

test.describe("navigation", () => {
  for (const section of SECTIONS) {
    test(`navbar link "${section.link}" opens a real page`, async ({ page }) => {
      await page.setViewportSize({ width: 1672, height: 941 });
      await page.goto("/");
      await page
        .getByRole("navigation", { name: "Main" })
        .getByRole("link", { name: section.link })
        .click();

      await expect(page).toHaveURL(section.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(section.heading);
      await expect(
        page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: section.link }),
      ).toHaveAttribute("aria-current", "page");
    });
  }

  test("every link on the landing resolves (no 404)", async ({ page, request }) => {
    await page.goto("/");
    const hrefs = await page
      .locator("a[href^='/']")
      .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href") ?? ""))]);
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
    }
  });

  test("hero calls to action lead to the collection and the racing room", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Buy an Agent Card" }).click();
    await expect(page).toHaveURL("/collection");
    await page.goBack();
    await page.getByRole("link", { name: "Enter the Racing Room" }).click();
    await expect(page).toHaveURL("/racing");
  });

  test("inner pages scroll after arriving from the desktop landing", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");
    await page.getByRole("link", { name: "Buy an Agent Card" }).click();
    await expect(page).toHaveURL("/collection");
    const overflow = await page.evaluate(() => getComputedStyle(document.body).overflowY);
    expect(overflow).not.toBe("hidden");
  });

  test("unknown pages show the custom 404", async ({ page }) => {
    const response = await page.goto("/does-not-exist");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  });

  test("there is no wallet button until wallet login works", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    for (const path of ["/", "/es", "/collection"]) {
      await page.goto(path);
      await expect(page.getByRole("button", { name: /wallet/i })).toHaveCount(0);
    }
  });
});

test.describe("live pages without a gateway", () => {
  test("the home collection teaser shows no invented price", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: "The Don: price unavailable right now, see the collection" }),
    ).toBeVisible();
    await expect(page.getByText("[ PRICE ]")).toHaveCount(0);
  });

  test("collection lists all 23 cards and says live data is not available", async ({ page }) => {
    await page.goto("/collection");
    await expect(page.getByRole("status")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2 })).toHaveCount(23);
    await expect(page.getByText("Status unknown")).toHaveCount(23);
  });

  test("developers explains buying with placeholders, not invented ids", async ({ page }) => {
    await page.goto("/developers");
    await expect(page.getByRole("heading", { name: "Buy an Agent Card" })).toBeVisible();
    await expect(page.getByText("https://<gateway-url>").first()).toBeVisible();
  });
});
