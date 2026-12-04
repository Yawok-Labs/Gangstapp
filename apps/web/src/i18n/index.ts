import { en, type Dictionary } from "./dictionaries/en";

export type { Dictionary };

export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

const dictionaries: Record<Locale, Dictionary> = { en };

/** Returns the UI dictionary for a locale. New locales are added to `dictionaries`. */
export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale];
}

/**
 * Fills `{name}` placeholders in a dictionary string.
 * Unknown placeholders are left untouched so missing values are visible.
 */
export function format(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}
