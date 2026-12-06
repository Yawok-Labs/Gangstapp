/**
 * Design tokens shared with the web (apps/web/src/styles/tokens.css,
 * docs/design/tokens.md). Keep both in sync.
 */
export const color = {
  navy950: "#050820",
  navy900: "#070a2d",
  navy850: "#0a0d33",
  navy800: "#0c1040",
  navy700: "#141a52",
  skyMid: "#0c0f3a",
  skyLow: "#1a1450",
  skyHorizon: "#3a1a5e",
  purple500: "#a068d0",
  purple700: "#4a2470",
  orange500: "#f8801f",
  orange400: "#f7a732",
  orange700: "#98450b",
  blue500: "#2d84f3",
  blue300: "#88d0f8",
  blue700: "#184787",
  gold400: "#e8c040",
  gold600: "#a26621",
  text: "#eceaf6",
  textMuted: "#c7c8d1",
  textInverse: "#120a05",
  up: "#4cdb81",
  down: "#f9575b",
  live: "#f04850",
  panel: "rgba(8, 10, 40, 0.92)",
  rowBorder: "#1a2350",
  cardRed: "#c63a32",
  cardMint: "#a0e0b0",
  cardViolet: "#a068d0",
} as const;

export const font = {
  pixel: "PixelifySans_700Bold",
  pixelSemi: "PixelifySans_600SemiBold",
  label: "Silkscreen_400Regular",
  labelBold: "Silkscreen_700Bold",
  ui: "Inter_400Regular",
  uiMedium: "Inter_500Medium",
  uiSemi: "Inter_600SemiBold",
  uiBold: "Inter_700Bold",
} as const;

/**
 * Money and counts use Inter with tabular figures: the pixel font is for
 * headings only, since its digits are hard to read at a glance.
 */
export const numeric = {
  fontFamily: font.uiBold,
  fontVariant: ["tabular-nums"],
} as const;

export const radius = { sm: 4, md: 6, lg: 10 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Minimum touch target (WCAG 2.5.5 / platform guidelines). */
export const touch = 44;
