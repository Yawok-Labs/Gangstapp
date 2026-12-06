import { describe, expect, it } from "vitest";

import { parseCollection, parseLedgerEntries, parseLedgerSummary, publicOrigin } from "./index.ts";

const amount = (hbar: string) => ({ tinybar: "0", hbar });

describe("publicOrigin", () => {
  it("keeps https and localhost origins only", () => {
    expect(publicOrigin("https://gangstapp-api.fly.dev/x")).toBe("https://gangstapp-api.fly.dev");
    expect(publicOrigin("http://localhost:8080")).toBe("http://localhost:8080");
    expect(publicOrigin("http://api.example")).toBeUndefined();
    expect(publicOrigin("nope")).toBeUndefined();
  });
});

describe("parseLedgerSummary", () => {
  const summary = {
    revenue: { total: amount("2.3"), external: amount("0"), team: amount("2.3") },
    refunds: amount("0"),
    expenses: { operating: amount("1"), setup: amount("63"), byCategory: {} },
    profit: { operating: amount("1.3"), netAfterSetup: amount("-61.7") },
    capital: { funding: amount("100"), withdrawals: amount("0") },
    sales: { total: 5, external: 0 },
    ledgerBalance: amount("37"),
  };

  it("defaults optional figures to zero and rejects missing required ones", () => {
    expect(parseLedgerSummary(summary)).toMatchObject({
      revenue: { roundTrip: "0" },
      expenses: { inference: "0" },
      sales: { roundTrip: 0 },
    });
    expect(parseLedgerSummary({ ...summary, refunds: undefined })).toBeUndefined();
  });
});

describe("parseLedgerEntries", () => {
  it("drops entries without a HashScan proof", () => {
    const base = {
      transactionId: "0.0.1-1-1",
      consensusAt: "2026-12-06T00:00:00Z",
      leg: "flow",
      kind: "revenue",
      category: "x402_payment",
      amount: amount("0.1"),
    };
    const parsed = parseLedgerEntries({
      entries: [
        { ...base, hashscanUrl: "https://hashscan.io/testnet/transaction/0.0.1-1-1" },
        { ...base, hashscanUrl: "https://evil.example" },
      ],
    });
    expect(parsed).toHaveLength(1);
  });
});

describe("parseCollection", () => {
  it("rejects unknown card statuses", () => {
    const body = {
      collection: { tokenId: "0.0.1", seller: "0.0.2", hashscanUrl: "https://hashscan.io/x" },
      price: { hbar: "1" },
      supply: { total: 1, available: 1, reserved: 0, sold: 0 },
      cards: [{ serial: 1, id: "the-don", status: "stolen" }],
    };
    expect(parseCollection(body)).toBeUndefined();
    expect(
      parseCollection({ ...body, cards: [{ serial: 1, id: "the-don", status: "available" }] })
        ?.cards,
    ).toHaveLength(1);
  });
});
