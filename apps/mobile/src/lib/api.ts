import {
  type LedgerEntry,
  type LedgerSummary,
  type LiveCollection,
  parseCollection,
  parseLedgerEntries,
  parseLedgerSummary,
} from "@gangstapp/api-client";

import { config } from "./config";

/**
 * Reads the same public APIs as the web. Returns undefined when a service is
 * not configured or does not answer, so screens show "unavailable" instead
 * of invented numbers.
 */
async function getJson(base: string | undefined, path: string): Promise<unknown> {
  if (!base) return undefined;
  const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) return undefined;
  return (await response.json()) as unknown;
}

export interface AgentLedger {
  account: string;
  summary: LedgerSummary;
  entries: LedgerEntry[];
}

export async function fetchAgentLedger(
  account: string,
  limit = 50,
): Promise<AgentLedger | undefined> {
  const root = `/api/v1/agents/${account}/ledger`;
  const [summary, entries] = await Promise.all([
    getJson(config.apiUrl, `${root}/summary`).then(parseLedgerSummary),
    getJson(config.apiUrl, `${root}?limit=${limit}`).then(parseLedgerEntries),
  ]);
  return summary && entries ? { account, summary, entries } : undefined;
}

export async function fetchCollection(): Promise<LiveCollection | undefined> {
  return parseCollection(await getJson(config.gatewayUrl, "/api/v1/nft/collection"));
}
