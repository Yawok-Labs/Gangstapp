import "server-only";

/**
 * Reads the public x402 gateway (services/x402-gateway) from the server.
 * The gateway is the source of live data; Hedera is the source of truth
 * behind it. When it is not configured or does not answer, callers show an
 * honest "unavailable" state instead of invented numbers.
 */

import {
  type LiveCollection,
  parseCollection,
  parseReportSample,
  publicOrigin,
  type ReportSample,
} from "@gangstapp/api-client";

export {
  type CardStatus,
  type LiveCard,
  type LiveCollection,
  parseCollection,
  parseReportSample,
  publicOrigin,
  type ReportSample,
} from "@gangstapp/api-client";

/** Public gateway base URL, or undefined when it is not deployed/configured. */
export function gatewayUrl(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  return publicOrigin(env.NEXT_PUBLIC_GATEWAY_URL);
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
