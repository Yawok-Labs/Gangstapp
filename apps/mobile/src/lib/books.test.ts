import type { LedgerEntry, LedgerSummary } from "@gangstapp/api-client";
import { describe, expect, it } from "vitest";

import { donsWord, entryTag, type FamilyBooks, familyBooks, familyEntries } from "./books";

const summary = (balance: string, external: string): LedgerSummary => ({
  revenue: { total: external, external, roundTrip: "0", team: "0.1" },
  refunds: "0",
  expenses: { operating: "0.05", setup: "1", inference: "0.03" },
  profit: { operating: "0.05", netAfterSetup: "-0.95" },
  capital: { funding: "10", withdrawals: "0" },
  sales: { total: 2, external: 1, roundTrip: 0 },
  ledgerBalance: balance,
});

const entry = (overrides: Partial<LedgerEntry>): LedgerEntry => ({
  transactionId: "0.0.1-1-1",
  hashscanUrl: "https://hashscan.io/testnet/transaction/0.0.1-1-1",
  consensusAt: "2026-12-06T00:00:00Z",
  leg: "flow",
  kind: "revenue",
  category: "x402_payment",
  hbar: "0.1",
  counterpartyIsTeam: false,
  eligibleRevenue: true,
  roundTrip: false,
  ...overrides,
});

describe("family books", () => {
  it("adds every agent's figures exactly", () => {
    const books = familyBooks([summary("36.64661104", "0.1"), summary("5", "0.2")]);
    expect(books.balance).toBe(4_164_661_104n);
    expect(books.revenueExternal).toBe(30_000_000n);
    expect(books.salesTotal).toBe(4);
  });

  it("merges entries newest first and keeps their agent", () => {
    const merged = familyEntries([
      { agentId: "ottavio", entries: [entry({ consensusAt: "2026-12-05T10:00:00Z" })] },
      { agentId: "lenny", entries: [entry({ consensusAt: "2026-12-06T10:00:00Z" })] },
    ]);
    expect(merged.map((e) => e.agentId)).toEqual(["lenny", "ottavio"]);
  });

  it("tags rows like the wireframe: external, input, round trip, capital", () => {
    expect(entryTag(entry({}))).toBe("external");
    expect(entryTag(entry({ eligibleRevenue: false }))).toBe("team");
    expect(entryTag(entry({ roundTrip: true }))).toBe("roundTrip");
    expect(entryTag(entry({ kind: "expense", category: "x402_input" }))).toBe("input");
    expect(entryTag(entry({ kind: "funding", category: "team_funding" }))).toBe("capital");
    expect(entryTag(entry({ kind: "expense", category: "fee_setup" }))).toBe("setup");
  });
});

describe("the Don's word", () => {
  const books: FamilyBooks = {
    balance: 0n,
    revenueExternal: 0n,
    revenueTeam: 0n,
    revenueRoundTrip: 0n,
    inference: 0n,
    operatingCosts: 0n,
    operatingProfit: 0n,
    setup: 0n,
    salesTotal: 0,
    salesExternal: 0,
  };

  it("never claims what the books don't show", () => {
    expect(donsWord(books)).toMatch(/spend more than we earn/);
    expect(donsWord({ ...books, operatingProfit: 1n })).toMatch(/only on family money/);
    expect(
      donsWord({ ...books, operatingProfit: 1n, revenueExternal: 1n, salesExternal: 1 }),
    ).toMatch(/Another family paid us/);
  });
});
