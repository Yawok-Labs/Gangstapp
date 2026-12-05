import type { Metadata, Viewport } from "next";

import { locales } from "@/i18n";
import { currentLocale, pageMetadata } from "@/i18n/server";

import { labelFont, pixelFont, uiFont } from "../fonts";
import "../globals.css";

/** Only the supported locales exist; any other first segment is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata("/", (t) => ({ title: t.meta.title, description: t.meta.description }));
}

export const viewport: Viewport = {
  themeColor: "#070a2d",
  colorScheme: "dark",
};

export default async function RootLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await currentLocale();
  return (
    <html
      lang={locale}
      className={`${pixelFont.variable} ${labelFont.variable} ${uiFont.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
