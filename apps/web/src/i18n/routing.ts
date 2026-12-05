/**
 * Locale routing, shared by the proxy and the app. No dictionary imports, so
 * the proxy stays small.
 *
 * English lives at the root (`/collection`), Spanish under `/es`
 * (`/es/collection`). Internally every page is under `app/[locale]`: the
 * proxy rewrites root paths to `/en/...` without changing the URL.
 */

export const locales = ["en", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Public URL of an app path in a locale: `/collection` → `/es/collection`. */
export function localePath(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === defaultLocale) return clean;
  if (clean === "/") return `/${locale}`;
  if (clean.startsWith("/#") || clean.startsWith("/?")) return `/${locale}${clean.slice(1)}`;
  return `/${locale}${clean}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "en" ? "es" : "en";
}

/** hreflang alternates for page metadata. */
export function languageAlternates(path: string): Record<string, string> {
  return {
    ...Object.fromEntries(locales.map((locale) => [locale, localePath(locale, path)])),
    "x-default": localePath(defaultLocale, path),
  };
}

/** Supported locale the browser prefers most, from an Accept-Language header. */
export function preferredLocale(acceptLanguage: string | null | undefined): Locale | undefined {
  if (!acceptLanguage) return undefined;
  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { language: tag.toLowerCase().split("-")[0] ?? "", weight, index };
    })
    .filter((entry) => entry.language && Number.isFinite(entry.weight) && entry.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  return ranked.map((entry) => entry.language).find(isLocale);
}

export type RouteDecision =
  | { action: "next"; locale: Locale }
  | { action: "rewrite"; pathname: string; locale: Locale }
  | { action: "redirect"; pathname: string };

/**
 * What the proxy does with a page request:
 * - `/es/...`: served as is.
 * - `/en/...`: redirected to the root path (one canonical URL per page).
 * - `/` on a first visit (no locale cookie) from a Spanish browser: redirected to `/es`.
 * - anything else: rewritten to `/en/...` (English at the root).
 */
export function routeRequest(
  pathname: string,
  options: { acceptLanguage?: string | null; cookieLocale?: string | undefined } = {},
): RouteDecision {
  const [, first = ""] = pathname.split("/");
  if (first === defaultLocale) {
    const rest = pathname.slice(defaultLocale.length + 1);
    return { action: "redirect", pathname: rest || "/" };
  }
  if (isLocale(first)) return { action: "next", locale: first };

  if (pathname === "/" && !options.cookieLocale) {
    const preferred = preferredLocale(options.acceptLanguage);
    if (preferred && preferred !== defaultLocale) {
      return { action: "redirect", pathname: localePath(preferred, "/") };
    }
  }
  return {
    action: "rewrite",
    pathname: `/${defaultLocale}${pathname === "/" ? "" : pathname}`,
    locale: defaultLocale,
  };
}
