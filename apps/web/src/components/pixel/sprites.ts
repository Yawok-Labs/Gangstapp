/**
 * Pixel icon grids drawn in code. One character = one pixel; "." is transparent.
 * These are interim UI icons, not the designer's illustrations (see config/art.ts).
 */

export interface PixelSprite {
  rows: readonly string[];
  palette: Readonly<Record<string, string>>;
}

export const HAT_LOGO: PixelSprite = {
  rows: [
    ".......hhhhhhhh.......",
    "......hooooooooh......",
    ".....oooooooooooo.....",
    ".....ooooodoooooo.....",
    ".....oooodddooooo.....",
    ".....oooooooooooo.....",
    ".....bbbbbbbbbbbb.....",
    "..oooooooooooooooooo..",
    ".oooooooooooooooooooo.",
    "oddddddddddddddddddddo",
    ".dd................dd.",
  ],
  palette: { o: "#f7a732", h: "#ffd27a", d: "#c0601a", b: "#3a1a0a" },
};

const HORSE_HEAD_ROWS = [
  "...m.m........",
  "..mmcm........",
  "..mcccc.......",
  ".mmcccccc.....",
  ".mcccceccc....",
  "mmcccccccccc..",
  "mccccccccccncc",
  "mccccccsscccc.",
  "mcccccc...ss..",
  "mccccc........",
  "mcccccc.......",
  ".ccccccc......",
  ".cccccccc.....",
  "..ssssssss....",
] as const;

export type HorseCoat = "grey" | "bay" | "chestnut" | "white" | "black";

const COATS: Record<HorseCoat, { c: string; s: string; m: string }> = {
  grey: { c: "#8a8fa3", s: "#5b5f73", m: "#3b3e4f" },
  bay: { c: "#c08a5a", s: "#8a5a34", m: "#5a3418" },
  chestnut: { c: "#a8683c", s: "#7a4424", m: "#4a2410" },
  white: { c: "#e4e4ee", s: "#a9a9bd", m: "#c9c9d8" },
  black: { c: "#141420", s: "#0a0a12", m: "#000000" },
};

export function horseHead(coat: HorseCoat): PixelSprite {
  const { c, s, m } = COATS[coat];
  return { rows: HORSE_HEAD_ROWS, palette: { c, s, m, e: "#0a0a12", n: "#2a1a1a" } };
}

export const AGENT_CARD: PixelSprite = {
  rows: [
    "gggggggggggggg",
    "gnnnnnnnnnnnng",
    "gnnnoooooonnng",
    "gnnoooooooonng",
    "gnoooooooooong",
    "gnnnkkkkkknnng",
    "gnnkkwkkwkknng",
    "gnnkkkkkkkknng",
    "gnnnkkffkknnng",
    "gnnnkffffknnng",
    "gnnnnkkkknnnng",
    "gnnppppppppnng",
    "gnpppprrppppng",
    "gggggggggggggg",
  ],
  palette: {
    g: "#e8c040",
    n: "#1a1f5c",
    o: "#f8801f",
    k: "#3a3a4a",
    w: "#f7d24a",
    f: "#8a8a9a",
    p: "#3a2470",
    r: "#f8801f",
  },
};

export const CHECKERED_FLAGS: PixelSprite = {
  rows: [
    "kwkwkwp..pwkwkwk",
    "wkwkwkp..pkwkwkw",
    "kwkwkwp..pwkwkwk",
    "wkwkwkp..pkwkwkw",
    "......p..p......",
    ".......pp.......",
    ".......pp.......",
    "......p..p......",
    ".....p....p.....",
    "....p......p....",
    "...p........p...",
    "..p..........p..",
    ".p............p.",
  ],
  palette: { k: "#0a0a12", w: "#f2f2f8", p: "#c9c9d8" },
};

export const HBAR_COIN: PixelSprite = {
  rows: [
    "..wwwww..",
    ".wwwwwww.",
    "wwnwwwnww",
    "wwnwwwnww",
    "wwnnnnnww",
    "wwnwwwnww",
    "wwnwwwnww",
    ".wwwwwww.",
    "..wwwww..",
  ],
  palette: { w: "#dcdcec", n: "#0a0d33" },
};

export type TrendKind = "up" | "flat" | "down";

export const TREND: Record<TrendKind, PixelSprite> = {
  up: { rows: ["...xxx...", "...xxx...", "xxxxxxxxx", "xxxxxxxxx"], palette: { x: "#4cdb81" } },
  flat: { rows: [".........", "xxxxxxxxx", "xxxxxxxxx", "........."], palette: { x: "#c7c8d1" } },
  down: { rows: ["xxxxxxxxx", "xxxxxxxxx", "...xxx...", "...xxx..."], palette: { x: "#f9575b" } },
};

export const ORNAMENT: PixelSprite = {
  rows: ["..ooo..", "..oyo..", "ooooooo", "oyyyyyo", "ooooooo", "..oyo..", "..ooo.."],
  palette: { o: "#f8a032", y: "#ffe08a" },
};
