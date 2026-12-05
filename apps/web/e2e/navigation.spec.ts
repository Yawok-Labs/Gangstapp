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

  test("the wallet button is disabled and explains why", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.goto("/");
    const wallet = page.getByRole("button", { name: "Connect Wallet" });
    await expect(wallet).toBeDisabled();
    await expect(wallet).toHaveAccessibleDescription("Wallet login is coming soon");
  });
});

test.describe("live pages without a gateway", () => {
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
