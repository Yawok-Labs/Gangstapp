import "server-only";

import { publicOrigin } from "./gateway.server";

/**
 * Reads the agent ledger from the public Go API (services/api, ADR 0007).
 * The API rebuilds it from the agent's on-chain transactions; when it is not
 * configured or does not answer, pages say so instead of inventing numbers.
 */

/** HCS topic where the agent publishes its ledger (ADR 0009). */
export const HCS_LEDGER_TOPIC = "0.0.11757512";
export const AGENT_ACCOUNT = "0.0.11750901";

export interface LedgerSummary {
  revenue: { total: string; external: string; roundTrip: string; team: string };
  refunds: string;
  expenses: { operating: string; setup: string; inference: string };
  profit: { operating: string; netAfterSetup: string };
  capital: { funding: string; withdrawals: string };
  sales: { total: number; external: number; roundTrip: number };
  ledgerBalance: string;
  syncedAt?: string;
}

export interface LedgerEntry {
  transactionId: string;
  hashscanUrl: string;
  consensusAt: string;
  leg: string;
  kind: string;
  category: string;
  hbar: string;
  counterparty?: string;
  counterpartyIsTeam: boolean;
  eligibleRevenue: boolean;
  roundTrip: boolean;
  memo?: string;
}

/** Public Go API base URL, or undefined when it is not deployed/configured. */
export function apiUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  return publicOrigin(env.NEXT_PUBLIC_API_URL);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
/** `{ tinybar, hbar }` → the exact HBAR string. */
const hbarOf = (value: unknown): string | undefined =>
  isRecord(value) ? str(value.hbar) : undefined;

/** Validates the API's summary; returns undefined if it is malformed. */
export function parseLedgerSummary(body: unknown): LedgerSummary | undefined {
  if (!isRecord(body)) return undefined;
  const { revenue, expenses, profit, capital, sales } = body;
  if (![revenue, expenses, profit, capital, sales].every(isRecord)) return undefined;
  const r = revenue as Record<string, unknown>;
  const e = expenses as Record<string, unknown>;
  const p = profit as Record<string, unknown>;
  const c = capital as Record<string, unknown>;
  const s = sales as Record<string, unknown>;
  const byCategory = isRecord(e.byCategory) ? e.byCategory : {};
  const summary = {
    revenue: {
      total: hbarOf(r.total),
      external: hbarOf(r.external),
      roundTrip: hbarOf(r.roundTrip) ?? "0",
      team: hbarOf(r.team),
    },
    refunds: hbarOf(body.refunds),
    expenses: {
      operating: hbarOf(e.operating),
      setup: hbarOf(e.setup),
      inference: hbarOf(byCategory.x402_input) ?? "0",
    },
    profit: { operating: hbarOf(p.operating), netAfterSetup: hbarOf(p.netAfterSetup) },
    capital: { funding: hbarOf(c.funding), withdrawals: hbarOf(c.withdrawals) },
    sales: { total: num(s.total), external: num(s.external), roundTrip: num(s.roundTrip) ?? 0 },
    ledgerBalance: hbarOf(body.ledgerBalance),
  };
  const missing = [
    summary.revenue,
    summary.expenses,
    summary.profit,
    summary.capital,
    summary.sales,
  ].some((group) => Object.values(group).some((value) => value === undefined));
  if (missing || !summary.refunds || !summary.ledgerBalance) return undefined;
  const syncedAt = isRecord(body.sync) ? str(body.sync.syncedAt) : undefined;
  return { ...(summary as LedgerSummary), ...(syncedAt ? { syncedAt } : {}) };
}

/** Validates a page of entries; malformed entries are dropped, not guessed. */
export function parseLedgerEntries(body: unknown): LedgerEntry[] | undefined {
  if (!isRecord(body) || !Array.isArray(body.entries)) return undefined;
  const entries: LedgerEntry[] = [];
  for (const raw of body.entries) {
    if (!isRecord(raw)) continue;
    const entry = {
      transactionId: str(raw.transactionId),
      hashscanUrl: str(raw.hashscanUrl),
      consensusAt: str(raw.consensusAt),
      leg: str(raw.leg),
      kind: str(raw.kind),
      category: str(raw.category),
      hbar: hbarOf(raw.amount),
    };
    if (Object.values(entry).some((value) => value === undefined)) continue;
    if (!entry.hashscanUrl?.startsWith("https://hashscan.io/")) continue;
    const counterparty = str(raw.counterparty);
    const memo = str(raw.memo);
    entries.push({
      ...(entry as Omit<LedgerEntry, "counterpartyIsTeam" | "eligibleRevenue" | "roundTrip">),
      counterpartyIsTeam: raw.counterpartyIsTeam === true,
      eligibleRevenue: raw.eligibleRevenue === true,
      roundTrip: raw.roundTrip === true,
      ...(counterparty ? { counterparty } : {}),
      ...(memo ? { memo } : {}),
    });
  }
  return entries;
}

async function getJson(path: string): Promise<unknown> {
  const base = apiUrl();
  if (!base) return undefined;
  try {
    const response = await fetch(`${base}${path}`, {
      next: { revalidate: 30 },
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok ? ((await response.json()) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

export async function fetchLedger(
  limit = 30,
): Promise<{ summary: LedgerSummary; entries: LedgerEntry[] } | undefined> {
  const root = `/api/v1/agents/${AGENT_ACCOUNT}/ledger`;
  const [summary, page] = await Promise.all([
    getJson(`${root}/summary`).then(parseLedgerSummary),
    getJson(`${root}?limit=${limit}`).then(parseLedgerEntries),
  ]);
  return summary && page ? { summary, entries: page } : undefined;
}
