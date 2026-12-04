import { describe, expect, it } from "vitest";

import { gridToRuns, pixelEllipse } from "./pixel";

describe("gridToRuns", () => {
  it("merges same-colored neighbours and skips transparent cells", () => {
    expect(gridToRuns(["aab.", ".bbb"], { a: "#a", b: "#b" })).toEqual([
      { x: 0, y: 0, width: 2, color: "#a" },
      { x: 2, y: 0, width: 1, color: "#b" },
      { x: 1, y: 1, width: 3, color: "#b" },
    ]);
  });

  it("treats unmapped characters as transparent", () => {
    expect(gridToRuns(["xyz"], {})).toEqual([]);
  });
});

describe("pixelEllipse", () => {
  const rects = pixelEllipse(50, 50, 20, 10, 2);

  it("snaps every rect to the pixel step", () => {
    for (const r of rects) {
      expect(r.height).toBe(2);
      expect(r.width % 4).toBe(0);
    }
  });

  it("is widest in the middle and symmetric", () => {
    const widths = rects.map((r) => r.width);
    expect(Math.max(...widths)).toBe(40);
    expect(widths).toEqual([...widths].reverse());
    for (const r of rects) expect(r.x + r.width / 2).toBe(50);
  });
});
