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

export type LiveStatus = "active" | "paused" | "not_set_up";

export interface FamilyStatus {
  operatorActions: "enabled" | "disabled";
  hcsLedgerTopic: string | null;
  agents: Record<string, LiveStatus>;
}

/** The family's live status, kept by the gateway (pauses survive restarts). */
export async function fetchFamilyStatus(): Promise<FamilyStatus | undefined> {
  const body = (await getJson(config.gatewayUrl, "/api/v1/family")) as
    | {
        operatorActions?: unknown;
        hcsLedgerTopic?: unknown;
        agents?: { id?: unknown; status?: unknown }[];
      }
    | undefined;
  if (!body || !Array.isArray(body.agents)) return undefined;
  const agents: Record<string, LiveStatus> = {};
  for (const a of body.agents) {
    if (
      typeof a.id === "string" &&
      (a.status === "active" || a.status === "paused" || a.status === "not_set_up")
    ) {
      agents[a.id] = a.status;
    }
  }
  return {
    operatorActions: body.operatorActions === "enabled" ? "enabled" : "disabled",
    hcsLedgerTopic: typeof body.hcsLedgerTopic === "string" ? body.hcsLedgerTopic : null,
    agents,
  };
}

export interface Commission {
  id: string;
  requestedAt: string;
  result:
    | {
        status: "ok";
        text: string;
        provider: string;
        cost: { hbar: string };
        payment: { transactionId: string; hashscanUrl: string };
      }
    | { status: "unavailable"; note: string };
}

export async function fetchCommissions(): Promise<Commission[] | undefined> {
  const body = (await getJson(config.gatewayUrl, "/api/v1/family/commissions")) as
    { commissions?: unknown } | undefined;
  return Array.isArray(body?.commissions) ? (body.commissions as Commission[]) : undefined;
}

export type OperatorResult<T> =
  { ok: true; body: T } | { ok: false; message: string; unauthorized: boolean };

/** An owner action (pause, resume, commission), authorised by the operator key. */
export async function operatorPost<T>(
  path: string,
  operatorKey: string,
  idempotencyKey?: string,
): Promise<OperatorResult<T>> {
  if (!config.gatewayUrl)
    return { ok: false, message: "Gateway not configured.", unauthorized: false };
  try {
    const response = await fetch(`${config.gatewayUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${operatorKey}`,
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      // A commission waits for a paid AI answer.
      signal: AbortSignal.timeout(60_000),
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
    } & T;
    if (response.ok) return { ok: true, body };
    return {
      ok: false,
      unauthorized: response.status === 401,
      message:
        response.status === 401
          ? "The operator key was refused."
          : (body.error?.message ?? `The gateway answered ${response.status}.`),
    };
  } catch (error) {
    return {
      ok: false,
      unauthorized: false,
      message: error instanceof Error ? error.message : "Network error",
    };
  }
}
