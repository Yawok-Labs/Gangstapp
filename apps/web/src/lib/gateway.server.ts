import "server-only";

/**
 * Reads the public x402 gateway (services/x402-gateway) from the server.
 * The gateway is the source of live data; Hedera is the source of truth
 * behind it. When it is not configured or does not answer, callers show an
 * honest "unavailable" state instead of invented numbers.
 */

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

/** Public gateway base URL, or undefined when it is not deployed/configured. */
export function gatewayUrl(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  return publicOrigin(env.NEXT_PUBLIC_GATEWAY_URL);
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

async function getJson(path: string, revalidate: number): Promise<unknown> {
  const base = gatewayUrl();
  if (!base) return undefined;
  try {
    const response = await fetch(`${base}${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(8_000),
    });
    return response.ok ? ((await response.json()) as unknown) : undefined;
  } catch {
    return undefined;
  }
}

export async function fetchCollection(): Promise<LiveCollection | undefined> {
  return parseCollection(await getJson("/api/v1/nft/collection", 15));
}

export async function fetchReportSample(): Promise<ReportSample | undefined> {
  return parseReportSample(await getJson("/api/v1/reports/account-health/sample", 60));
}
