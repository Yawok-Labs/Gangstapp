import { expect, test } from "@playwright/test";

const SPANISH_SECTIONS = [
  { link: "Colección", path: "/es/collection", heading: "Colección de Agentes" },
  { link: "Carreras", path: "/es/racing", heading: "Sala de Carreras" },
  { link: "Informes", path: "/es/reports", heading: "Informes" },
  { link: "Desarrolladores", path: "/es/developers", heading: "Desarrolladores" },
] as const;

test.describe("Spanish", () => {
  test("the Spanish home is in Spanish and declares it", async ({ page }) => {
    await page.goto("/es");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.getByRole("link", { name: "Compra una Agent Card" })).toBeVisible();
  });

  for (const section of SPANISH_SECTIONS) {
    test(`navbar link "${section.link}" stays in Spanish`, async ({ page }) => {
      await page.setViewportSize({ width: 1672, height: 941 });
      await page.goto("/es");
      await page
        .getByRole("navigation", { name: "Principal" })
        .getByRole("link", { name: section.link })
        .click();
      await expect(page).toHaveURL(section.path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(section.heading);
    });
  }

  test("the switcher keeps the page and changes the language", async ({ page }) => {
    await page.setViewportSize({ width: 1672, height: 941 });
    await page.goto("/collection");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("link", { name: "Ver en español" }).click();
    await expect(page).toHaveURL("/es/collection");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Colección de Agentes");
    await page.getByRole("link", { name: "View in English" }).click();
    await expect(page).toHaveURL("/collection");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Agent Collection");
  });

  test("/en URLs redirect to their canonical root URL", async ({ page }) => {
    await page.goto("/en/developers");
    await expect(page).toHaveURL("/developers");
  });

  test("a Spanish browser lands on /es the first time only", async ({ browser }) => {
    const context = await browser.newContext({ locale: "es-ES" });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page).toHaveURL("/es");
    // After choosing English, the home page stays in English.
    await page.getByRole("link", { name: "View in English" }).first().click();
    await expect(page).toHaveURL("/");
    await page.goto("/");
    await expect(page).toHaveURL("/");
    await context.close();
  });

  test("unknown Spanish pages show the Spanish 404", async ({ page }) => {
    const response = await page.goto("/es/no-existe");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Página no encontrada");
  });

  test("every link on the Spanish home resolves and stays in Spanish", async ({
    page,
    request,
  }) => {
    await page.goto("/es");
    const hrefs = await page
      .locator("a[href^='/']")
      .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href") ?? ""))]);
    for (const href of hrefs) {
      const switcher = href === "/";
      if (!switcher) expect(href, href).toMatch(/^\/es(\/|$|#)/);
      const response = await request.get(href);
      expect(response.status(), href).toBe(200);
    }
  });

  test("NFT metadata is not localized", async ({ request }) => {
    const response = await request.get("/nft/metadata/the-don.json");
    expect(response.status()).toBe(200);
  });
});
