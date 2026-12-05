import "server-only";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

import {
  type Dictionary,
  getDictionary,
  isLocale,
  languageAlternates,
  type Locale,
  localePath,
} from "./index";

/** Locale of the current request, from the `[locale]` root segment. */
export async function currentLocale(): Promise<Locale> {
  const value = await rootLocale();
  if (!value || !isLocale(value)) notFound();
  return value;
}

export async function currentDictionary(): Promise<Dictionary> {
  return getDictionary(await currentLocale());
}

/** Title, description, canonical URL and hreflang alternates of a page. */
export async function pageMetadata(
  path: string,
  pick: (t: Dictionary) => { title: string; description: string },
): Promise<Metadata> {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  const { title, description } = pick(t);
  return {
    title,
    description,
    alternates: { canonical: localePath(locale, path), languages: languageAlternates(path) },
    openGraph: { title, description, locale: t.lang.openGraph },
  };
}
