import { describe, expect, it } from "vitest";

import { languageAlternates, localePath, preferredLocale, routeRequest } from "./routing";

describe("localePath", () => {
  it("keeps English at the root and prefixes Spanish", () => {
    expect(localePath("en", "/collection")).toBe("/collection");
    expect(localePath("es", "/collection")).toBe("/es/collection");
    expect(localePath("es", "/")).toBe("/es");
    expect(localePath("es", "/developers#buy-a-card")).toBe("/es/developers#buy-a-card");
    expect(localePath("en", "/")).toBe("/");
  });

  it("builds hreflang alternates", () => {
    expect(languageAlternates("/reports")).toEqual({
      en: "/reports",
      es: "/es/reports",
      "x-default": "/reports",
    });
  });
});

describe("preferredLocale", () => {
  it("picks the supported language with the highest weight", () => {
    expect(preferredLocale("es-CL,es;q=0.9,en;q=0.8")).toBe("es");
    expect(preferredLocale("en-US,en;q=0.9,es;q=0.8")).toBe("en");
    expect(preferredLocale("fr-FR,fr;q=0.9,es;q=0.5")).toBe("es");
    expect(preferredLocale("de;q=1,en;q=0")).toBeUndefined();
    expect(preferredLocale(null)).toBeUndefined();
  });
});

describe("routeRequest", () => {
  it("rewrites root paths to English", () => {
    expect(routeRequest("/collection")).toEqual({
      action: "rewrite",
      pathname: "/en/collection",
      locale: "en",
    });
    expect(routeRequest("/")).toEqual({ action: "rewrite", pathname: "/en", locale: "en" });
  });

  it("serves /es as is", () => {
    expect(routeRequest("/es/collection")).toEqual({ action: "next", locale: "es" });
    expect(routeRequest("/es")).toEqual({ action: "next", locale: "es" });
  });

  it("redirects /en paths to their canonical root URL", () => {
    expect(routeRequest("/en/collection")).toEqual({ action: "redirect", pathname: "/collection" });
    expect(routeRequest("/en")).toEqual({ action: "redirect", pathname: "/" });
  });

  it("sends a Spanish browser to /es on the first visit to the home page only", () => {
    const spanish = { acceptLanguage: "es-ES,es;q=0.9" };
    expect(routeRequest("/", spanish)).toEqual({ action: "redirect", pathname: "/es" });
    expect(routeRequest("/", { ...spanish, cookieLocale: "en" }).action).toBe("rewrite");
    expect(routeRequest("/collection", spanish).action).toBe("rewrite");
  });

  it("does not treat lookalike segments as locales", () => {
    expect(routeRequest("/english").action).toBe("rewrite");
    expect(routeRequest("/espanol").action).toBe("rewrite");
  });
});
