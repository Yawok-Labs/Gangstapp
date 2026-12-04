import { describe, expect, it } from "vitest";

import { randomInt, seededRandom } from "./seededRandom";

describe("seededRandom", () => {
  it("is deterministic for the same seed", () => {
    const a = seededRandom(42);
    const b = seededRandom(42);
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b));
  });

  it("differs across seeds", () => {
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  it("stays within [0, 1)", () => {
    const rand = seededRandom(7);
    for (let i = 0; i < 1000; i++) {
      const v = rand();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("randomInt", () => {
  it("returns integers within inclusive bounds", () => {
    const rand = seededRandom(3);
    const values = Array.from({ length: 500 }, () => randomInt(rand, 2, 5));
    expect(new Set(values)).toEqual(new Set([2, 3, 4, 5]));
  });
});
