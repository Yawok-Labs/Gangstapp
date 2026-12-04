import { describe, expect, it } from "vitest";

import { buildSkyline, buildSpecks, buildStars, SCENE, SCENE_MAX_X, snap } from "./geometry";

const skyline = {
  seed: 11,
  baseY: 545,
  minHeight: 100,
  maxHeight: 300,
  minWidth: 40,
  maxWidth: 90,
  litRatio: 0.3,
  windowSize: 6,
  windowGap: 8,
};

describe("scene geometry", () => {
  it("is deterministic so server and client render the same scene", () => {
    expect(buildStars(1, 50, 300)).toEqual(buildStars(1, 50, 300));
    expect(buildSkyline(skyline)).toEqual(buildSkyline(skyline));
  });

  it("keeps stars inside the sky area", () => {
    for (const star of buildStars(2, 200, 300)) {
      expect(star.x).toBeGreaterThanOrEqual(SCENE.minX);
      expect(star.x).toBeLessThanOrEqual(SCENE_MAX_X);
      expect(star.y).toBeLessThanOrEqual(300);
    }
  });

  it("covers the whole canvas width with buildings sitting on the base line", () => {
    const buildings = buildSkyline(skyline);
    expect(buildings[0]?.x).toBe(SCENE.minX);
    const last = buildings.at(-1);
    expect(last && last.x + last.width).toBeGreaterThanOrEqual(SCENE_MAX_X);
    for (const b of buildings) expect(b.y + b.height).toBe(skyline.baseY);
  });

  it("places windows inside their building", () => {
    for (const b of buildSkyline(skyline)) {
      for (const w of b.windows) {
        expect(w.x).toBeGreaterThanOrEqual(b.x);
        expect(w.x + skyline.windowSize).toBeLessThanOrEqual(b.x + b.width);
        expect(w.y).toBeGreaterThanOrEqual(b.y);
      }
    }
  });

  it("applies the height profile", () => {
    const flat = buildSkyline({ ...skyline, profile: () => 0.5 });
    for (const b of flat) expect(b.height).toBeLessThanOrEqual(skyline.maxHeight * 0.5 + 4);
  });

  it("snaps specks to the pixel grid", () => {
    for (const s of buildSpecks(3, 50, { y: 600, height: 40 }, ["#a", "#b"])) {
      expect(Math.abs(s.x % 3)).toBe(0);
      expect(["#a", "#b"]).toContain(s.color);
    }
  });

  it("snap rounds to the nearest step", () => {
    expect(snap(10, 4)).toBe(12);
    expect(snap(9, 4)).toBe(8);
  });
});
