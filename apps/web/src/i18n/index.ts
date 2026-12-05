import { en, type Dictionary } from "./dictionaries/en";
import { es } from "./dictionaries/es";

export type { Dictionary };

import { defaultLocale, isLocale, type Locale } from "./routing";

export {
  defaultLocale,
  isLocale,
  languageAlternates,
  type Locale,
  localePath,
  locales,
  otherLocale,
} from "./routing";

const dictionaries: Record<Locale, Dictionary> = { en, es };

/** Returns the UI dictionary for a locale. New locales are added to `dictionaries`. */
export function getDictionary(locale: Locale = defaultLocale): Dictionary {
  return dictionaries[locale];
}

/** Locale of a dictionary (its `lang.code`), defaulting to English. */
export function localeOf(t: Pick<Dictionary, "lang">): Locale {
  return isLocale(t.lang.code) ? t.lang.code : defaultLocale;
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

/** Translated narrative role of a card (falls back to the English label). */
export function roleLabel(t: Pick<Dictionary, "cards">, role: string): string {
  return (t.cards.roles as Record<string, string | undefined>)[role] ?? role;
}

/** Translated species with its article, e.g. "a gorilla" / "un gorila". */
export function speciesLabel(t: Pick<Dictionary, "cards">, species: string): string {
  return (t.cards.species as Record<string, string | undefined>)[species] ?? species;
}
