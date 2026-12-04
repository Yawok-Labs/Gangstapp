import { describe, expect, it } from "vitest";

import { formatCountdown, formatDistance, formatOdds } from "./format";

describe("formatOdds", () => {
  it("renders fractional odds", () => {
    expect(formatOdds({ numerator: 9, denominator: 2 })).toBe("9/2");
  });
});

describe("formatCountdown", () => {
  it.each([
    [252, "04:12"],
    [0, "00:00"],
    [59, "00:59"],
    [600, "10:00"],
    [-5, "00:00"],
    [61.9, "01:01"],
  ])("formats %s seconds as %s", (input, expected) => {
    expect(formatCountdown(input)).toBe(expected);
  });
});

describe("formatDistance", () => {
  it("groups thousands", () => {
    expect(formatDistance(1200)).toBe("1,200m");
  });
});
