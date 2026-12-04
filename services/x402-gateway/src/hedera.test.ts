import { describe, expect, it } from "vitest";

import { hashscanTransactionUrl, isEntityId, toMirrorTransactionId } from "./hedera.js";

describe("hedera helpers", () => {
  it("converts SDK transaction ids to mirror form", () => {
    expect(toMirrorTransactionId("0.0.123@1700000000.000000042")).toBe(
      "0.0.123-1700000000-000000042",
    );
    expect(toMirrorTransactionId("0.0.123-1700000000-000000042")).toBe(
      "0.0.123-1700000000-000000042",
    );
  });

  it("builds testnet HashScan links", () => {
    expect(hashscanTransactionUrl("0.0.1@1.2")).toBe(
      "https://hashscan.io/testnet/transaction/0.0.1-1-2",
    );
  });

  it("validates entity ids", () => {
    expect(isEntityId("0.0.429274")).toBe(true);
    expect(isEntityId("0.0.")).toBe(false);
    expect(isEntityId("1.0.5")).toBe(false);
  });
});
