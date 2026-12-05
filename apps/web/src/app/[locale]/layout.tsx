import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import { getDictionary } from "@/i18n";

import { labelFont, pixelFont, uiFont } from "./fonts";
import "./globals.css";

const t = getDictionary();

export const metadata: Metadata = {
  title: t.meta.title,
  description: t.meta.description,
};

export const viewport: Viewport = {
  themeColor: "#070a2d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${pixelFont.variable} ${labelFont.variable} ${uiFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
