import { describe, expect, it } from "vitest";

import { format, getDictionary } from "./index";

describe("format", () => {
  it("replaces every placeholder", () => {
    expect(format("Pick #{number} – {odds}", { number: 3, odds: "9/2" })).toBe("Pick #3 – 9/2");
  });

  it("keeps unknown placeholders visible", () => {
    expect(format("Hello {name}", {})).toBe("Hello {name}");
  });
});

describe("getDictionary", () => {
  it("returns English by default", () => {
    expect(getDictionary().nav.connectWallet).toBe("Connect Wallet");
  });
});
