import type { LedgerEntry, LedgerSummary } from "@gangstapp/api-client";

import { sumHbar } from "./money";

/**
 * The family's books: each agent keeps its own ledger and account (CLAUDE.md §5);
 * the family view adds them up per category, in tinybar. Capital moves
 * between family accounts are not revenue, so they are left out of P&L.
 */
export interface FamilyBooks {
  balance: bigint;
  revenueExternal: bigint;
  revenueTeam: bigint;
  revenueRoundTrip: bigint;
  inference: bigint;
  operatingCosts: bigint;
  operatingProfit: bigint;
  setup: bigint;
  salesTotal: number;
  salesExternal: number;
}

export function familyBooks(summaries: readonly LedgerSummary[]): FamilyBooks {
  const pick = (f: (s: LedgerSummary) => string) => sumHbar(summaries.map(f));
  return {
    balance: pick((s) => s.ledgerBalance),
    revenueExternal: pick((s) => s.revenue.external),
    revenueTeam: pick((s) => s.revenue.team),
    revenueRoundTrip: pick((s) => s.revenue.roundTrip),
    inference: pick((s) => s.expenses.inference),
    operatingCosts: pick((s) => s.expenses.operating),
    operatingProfit: pick((s) => s.profit.operating),
    setup: pick((s) => s.expenses.setup),
    salesTotal: summaries.reduce((n, s) => n + s.sales.total, 0),
    salesExternal: summaries.reduce((n, s) => n + s.sales.external, 0),
  };
}

export interface FamilyEntry extends LedgerEntry {
  /** Family agent id that owns this entry. */
  agentId: string;
}

/** Newest first, across agents. */
export function familyEntries(
  ledgers: readonly { agentId: string; entries: readonly LedgerEntry[] }[],
): FamilyEntry[] {
  return ledgers
    .flatMap(({ agentId, entries }) => entries.map((e) => ({ ...e, agentId })))
    .sort((a, b) => (a.consensusAt < b.consensusAt ? 1 : a.consensusAt > b.consensusAt ? -1 : 0));
}

export type EntryTag =
  "external" | "team" | "roundTrip" | "input" | "capital" | "fee" | "setup" | "refund";

/** The label shown on each ledger row (wireframe: EXTERNO / INSUMO / SWAP / CAPITAL). */
export function entryTag(entry: LedgerEntry): EntryTag {
  if (entry.kind === "revenue") {
    if (entry.roundTrip) return "roundTrip";
    return entry.eligibleRevenue ? "external" : "team";
  }
  if (entry.category === "x402_input") return "input";
  if (entry.kind === "funding" || entry.kind === "withdrawal") return "capital";
  if (entry.kind === "refund") return "refund";
  if (entry.category === "fee_setup") return "setup";
  return "fee";
}

const OUTFLOWS = new Set(["expense", "refund", "withdrawal"]);

export function isOutflow(entry: LedgerEntry): boolean {
  return OUTFLOWS.has(entry.kind);
}

/**
 * What the Don says on the Home screen. Narrative, but always true to the
 * books: it never claims profit or outside customers that aren't there.
 */
export function donsWord(books: FamilyBooks): string {
  if (books.operatingProfit <= 0n) return "We spend more than we earn. Tighten the belt.";
  if (books.revenueExternal === 0n)
    return "We profit, but only on family money. Find outside customers.";
  return books.salesExternal === 1
    ? "Business is good. Another family paid us. We want more."
    : `Business is good. ${books.salesExternal.toString()} sales to other families.`;
}

/** Lenny's HCS submissions: one tiny fee per published transaction. */
export function isBookkeeping(entry: { memo?: string }): boolean {
  return entry.memo?.startsWith("Gangstapp HCS ledger") ?? false;
}
