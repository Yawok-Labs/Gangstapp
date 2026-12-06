import { describe, expect, it } from "vitest";

import { formatHbar, sumHbar, toTinybar } from "./money";

describe("money", () => {
  it("parses HBAR strings exactly", () => {
    expect(toTinybar("0.06123675")).toBe(6_123_675n);
    expect(toTinybar("37.21650422")).toBe(3_721_650_422n);
    expect(toTinybar("-62.78349578")).toBe(-6_278_349_578n);
    expect(() => toTinybar("1e3")).toThrow();
  });

  it("sums without float error", () => {
    expect(sumHbar(["0.1", "0.2"])).toBe(30_000_000n);
  });

  it("formats with grouping, trimmed decimals and a real minus sign", () => {
    expect(formatHbar(123_456_789_000n)).toBe("1,234.56789");
    expect(formatHbar(-6_123_675n, 4)).toBe("−0.0612");
    expect(formatHbar(0n)).toBe("0");
    expect(formatHbar(-1n, 4)).toBe("0");
  });
});
