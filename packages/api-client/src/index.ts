/**
 * Typed readers for Gangstapp's public APIs, shared by the web and the mobile app.
 *
 * - The x402 gateway (services/x402-gateway): Agent Card collection, report sample.
 * - The Go ledger API (services/api, ADR 0007): agent ledgers rebuilt from the chain.
 *
 * Every parser validates the response and returns undefined (or drops the bad
 * item) instead of guessing, so clients show an honest "unavailable" state.
 * Amounts stay as exact decimal strings: never floats for money.
 */

/** HCS topic where the agent publishes its ledger (ADR 0009). */
/** The family's books on HCS, written by Lenny (ADR 0011). */
export const HCS_LEDGER_TOPIC = "0.0.11758126";
/** Ottavio's earlier topic (ADR 0009), kept as history; no longer written to. */
export const HCS_LEDGER_TOPIC_V1 = "0.0.11757512";
/** The first Gangstapp agent (Ottavio, the Consigliere). */
export const AGENT_ACCOUNT = "0.0.11750901";

export type CardStatus = "available" | "reserved" | "sold";

export interface LiveCard {
  serial: number;
  id: string;
  status: CardStatus;
  owner?: string;
}

export interface LiveCollection {
  tokenId: string;
  seller: string;
  hashscanUrl: string;
  priceHbar: string;
  supply: { total: number; available: number; reserved: number; sold: number };
  cards: LiveCard[];
}

export interface ReportSample {
  priceHbar: string;
  account: string;
  generatedAt: string;
  balanceHbar: string;
  receivedHbar: string;
  sentHbar: string;
  feesHbar: string;
  netHbar: string;
  transactions: number;
  failed: number;
  runwayDays: number | null;
  signals: { level: string; code: string; message: string }[];
}

/** Origin of a public service URL: https only (http allowed for localhost). */
export function publicOrigin(value: string | undefined): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return undefined;
    return url.origin;
  } catch {
    return undefined;
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const str = (value: unknown): string | undefined => (typeof value === "string" ? value : undefined);
const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;
const STATUSES: readonly string[] = ["available", "reserved", "sold"];

/** Validates the gateway's collection response; returns undefined if it is malformed. */
export function parseCollection(body: unknown): LiveCollection | undefined {
  if (!isRecord(body) || !isRecord(body.collection) || !isRecord(body.price)) return undefined;
  if (!isRecord(body.supply) || !Array.isArray(body.cards)) return undefined;
  const tokenId = str(body.collection.tokenId);
  const seller = str(body.collection.seller);
  const hashscanUrl = str(body.collection.hashscanUrl);
  const priceHbar = str(body.price.hbar);
  const supply = {
    total: num(body.supply.total),
    available: num(body.supply.available),
    reserved: num(body.supply.reserved),
    sold: num(body.supply.sold),
  };
  if (!tokenId || !seller || !hashscanUrl || !priceHbar) return undefined;
  if (Object.values(supply).some((value) => value === undefined)) return undefined;

  const cards: LiveCard[] = [];
  for (const raw of body.cards) {
    if (!isRecord(raw)) return undefined;
    const serial = num(raw.serial);
    const id = str(raw.id);
    const status = str(raw.status);
    if (serial === undefined || !id || !status || !STATUSES.includes(status)) return undefined;
    const owner = str(raw.owner);
    cards.push({ serial, id, status: status as CardStatus, ...(owner ? { owner } : {}) });
  }
  return {
    tokenId,
    seller,
    hashscanUrl,
    priceHbar,
    supply: supply as LiveCollection["supply"],
    cards,
  };
}

/** Validates the free report sample; returns undefined if it is malformed. */
export function parseReportSample(body: unknown): ReportSample | undefined {
  if (!isRecord(body) || !isRecord(body.report)) return undefined;
  const r = body.report;
  if (!isRecord(r.balance) || !isRecord(r.hbar) || !isRecord(r.activity)) return undefined;
  const hbar = (key: string) => {
    const entry = isRecord(r.hbar) ? r.hbar[key] : undefined;
    return isRecord(entry) ? str(entry.hbar) : undefined;
  };
  const sample = {
    priceHbar: isRecord(body.price) ? str(body.price.hbar) : undefined,
    account: str(r.account),
    generatedAt: str(r.generatedAt),
    balanceHbar: str(r.balance.hbar),
    receivedHbar: hbar("received"),
    sentHbar: hbar("sent"),
    feesHbar: hbar("feesPaid"),
    netHbar: hbar("net"),
    transactions: num(r.activity.transactions),
  };
  if (Object.values(sample).some((value) => value === undefined)) return undefined;
  const failed = num(r.activity.failed) ?? 0;
  const runwayDays = num(r.activity.runwayDays) ?? null;
  const signals = Array.isArray(r.signals)
    ? r.signals.filter(isRecord).map((s) => ({
        level: str(s.level) ?? "info",
        code: str(s.code) ?? "",
        message: str(s.message) ?? "",
      }))
    : [];
  return {
    ...(sample as Omit<ReportSample, "signals" | "failed" | "runwayDays">),
    failed,
    runwayDays,
    signals,
  };
}

/** `{ tinybar, hbar }` → the exact HBAR string. */
const hbarOf = (value: unknown): string | undefined =>
  isRecord(value) ? str(value.hbar) : undefined;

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
