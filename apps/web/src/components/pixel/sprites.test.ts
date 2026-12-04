import { describe, expect, it } from "vitest";

import * as sprites from "./sprites";
import type { PixelSprite } from "./sprites";

const all: [string, PixelSprite][] = [
  ["HAT_LOGO", sprites.HAT_LOGO],
  ["AGENT_CARD", sprites.AGENT_CARD],
  ["CHECKERED_FLAGS", sprites.CHECKERED_FLAGS],
  ["HBAR_COIN", sprites.HBAR_COIN],
  ["ORNAMENT", sprites.ORNAMENT],
  ["horse grey", sprites.horseHead("grey")],
  ...Object.entries(sprites.TREND).map(([k, v]): [string, PixelSprite] => [`trend ${k}`, v]),
];

describe.each(all)("%s sprite", (_name, sprite) => {
  it("has rows of equal width", () => {
    const widths = new Set(sprite.rows.map((r) => r.length));
    expect(widths.size).toBe(1);
  });

  it("only uses characters defined in its palette", () => {
    const used = new Set(sprite.rows.join("").replaceAll(".", ""));
    for (const char of used) expect(sprite.palette).toHaveProperty(char);
  });
});
