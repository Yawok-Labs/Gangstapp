import { Inter, Pixelify_Sans, Silkscreen } from "next/font/google";

// TODO(design): provisional fonts until the designer confirms the final families.
// When they arrive, swap these for next/font/local files in public/fonts.

/** Headlines, logo and countdown digits. */
export const pixelFont = Pixelify_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-pixel",
  display: "swap",
});

/** Small caps labels, chips and ticker. */
export const labelFont = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-label",
  display: "swap",
});

/** UI text and numbers. */
export const uiFont = Inter({
  subsets: ["latin"],
  variable: "--font-ui",
  display: "swap",
});
