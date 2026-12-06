import "server-only";

import {
  AGENT_ACCOUNT,
  type LedgerEntry,
  type LedgerSummary,
  parseLedgerEntries,
  parseLedgerSummary,
  publicOrigin,
} from "@gangstapp/api-client";

/**
 * Reads the agent ledger from the public Go API (services/api, ADR 0007).
 * The API rebuilds it from the agent's on-chain transactions; when it is not
 * configured or does not answer, pages say so instead of inventing numbers.
 */

export {
  AGENT_ACCOUNT,
  HCS_LEDGER_TOPIC,
  type LedgerEntry,
  type LedgerSummary,
  parseLedgerEntries,
  parseLedgerSummary,
} from "@gangstapp/api-client";

/** Public Go API base URL, or undefined when it is not deployed/configured. */
export function apiUrl(env: Record<string, string | undefined> = process.env): string | undefined {
  return publicOrigin(env.NEXT_PUBLIC_API_URL);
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
