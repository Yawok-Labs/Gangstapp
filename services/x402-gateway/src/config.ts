import { z } from "zod";

import { HBAR_ASSET, HEDERA_TESTNET, TESTNET_MIRROR_NODE_URL, isEntityId } from "./hedera.js";
import type { InferenceSettings } from "./inference/summary.js";

const entityId = z.string().trim().refine(isEntityId, "must be a Hedera account id like 0.0.12345");
const atomicAmount = z
  .string()
  .trim()
  .regex(/^[1-9]\d*$/, "must be a positive integer in the asset's smallest unit");

const schema = z.object({
  /** Falls back to PORT, which hosts such as Railway or Render assign. */
  X402_GATEWAY_PORT: z.coerce.number().int().min(1).max(65535).default(8402),
  HEDERA_NETWORK: z
    .string()
    .default(HEDERA_TESTNET)
    .refine((value) => value === HEDERA_TESTNET, {
      error: `only ${HEDERA_TESTNET} is allowed in this PoC (CLAUDE.md §9: no mainnet by default)`,
    }),
  X402_FACILITATOR_URL: z.url().default("https://x402.org/facilitator"),
  X402_PAY_TO_ACCOUNT_ID: entityId,
  X402_PRICE_ASSET: z
    .string()
    .trim()
    .default(HBAR_ASSET)
    .refine(isEntityId, "must be 0.0.0 (HBAR) or an HTS token id"),
  /** Smallest unit: tinybars for HBAR (1 HBAR = 10^8), token units otherwise. Default 0.01 HBAR. */
  X402_PRICE_AMOUNT: atomicAmount.default("1000000"),
  X402_MAX_TIMEOUT_SECONDS: z.coerce.number().int().min(10).max(300).default(60),
  HEDERA_MIRROR_NODE_URL: z.url().default(TESTNET_MIRROR_NODE_URL),
  /** Optional JSONL file where settlement receipts are appended. */
  X402_RECEIPTS_FILE: z.string().trim().min(1).optional(),
  /** Completed paid requests, replayed on retry; survives restarts. Memory only if unset. */
  X402_IDEMPOTENCY_FILE: z.string().trim().min(1).optional(),
  /** Agent Card sales: enabled when NFT_TOKEN_ID and AGENT_ACCOUNT_ID are set. */
  NFT_TOKEN_ID: entityId.optional(),
  AGENT_ACCOUNT_ID: entityId.optional(),
  /** Price per card in tinybar. Default 1 HBAR (team decision, 2026-12-05). */
  NFT_PRICE_TINYBAR: atomicAmount.default("100000000"),
  /** Account health report price in tinybar. Default 0.1 HBAR (team decision, 2026-12-05). */
  REPORT_PRICE_TINYBAR: atomicAmount.default("10000000"),
  PUBLIC_WEB_ORIGIN: z.url().default("https://gangstapp.vercel.app"),
  /** Optional JSONL file that persists orders across restarts. */
  X402_ORDERS_FILE: z.string().trim().min(1).optional(),
  /** AI summary in paid reports, bought by the agent over x402. Enabled when the URL is set. */
  INFERENCE_URL: z
    .url()
    .refine((value) => value.startsWith("https://"), "must be an https URL")
    .optional(),
  INFERENCE_MODEL: z.string().trim().min(1).default("nvidia/nemotron-3.5-bolt"),
  /** The provider's account: the agent refuses to pay anyone else. */
  INFERENCE_PAY_TO: entityId.optional(),
  /** Default 0.08 HBAR: must stay below the report price so every sale covers its input. */
  INFERENCE_MAX_TINYBAR_PER_CALL: atomicAmount.default("8000000"),
  /** Default 2 HBAR per UTC day. */
  INFERENCE_DAILY_BUDGET_TINYBAR: atomicAmount.default("200000000"),
  /** Topic where the agent publishes its ledger (submit key = agent key). */
  HCS_LEDGER_TOPIC_ID: entityId.optional(),
  /** Public Go API that classifies the ledger (source of the messages). */
  LEDGER_API_URL: z
    .url()
    .refine((u) => u.startsWith("https://") || u.startsWith("http://localhost"), "must be https")
    .optional(),
  HCS_LEDGER_DAILY_MESSAGES: z.coerce.number().int().min(1).max(5000).default(200),
  HCS_LEDGER_INTERVAL_SECONDS: z.coerce.number().int().min(10).max(3600).default(60),
});

/** Paid account health report, sold by the agent (enabled with AGENT_ACCOUNT_ID). */
export interface ReportSettings {
  agentAccountId: string;
  priceTinybar: string;
  /** AI summary bought by the agent for each paid report. */
  inference?: InferenceSettings;
}

export interface SalesSettings {
  tokenId: string;
  agentAccountId: string;
  priceTinybar: string;
  webOrigin: string;
  ordersFile?: string;
}

/** Ledger published on HCS by the agent (enabled with HCS_LEDGER_TOPIC_ID). */
export interface HcsLedgerSettings {
  topicId: string;
  agentAccountId: string;
  apiUrl: string;
  dailyLimit: number;
  intervalMs: number;
}

export type GatewayConfig = {
  port: number;
  network: typeof HEDERA_TESTNET;
  facilitatorUrl: string;
  payTo: string;
  price: { asset: string; amount: string };
  maxTimeoutSeconds: number;
  mirrorNodeUrl: string;
  receiptsFile?: string;
  idempotencyFile?: string;
  /** Present only when NFT sales are configured. Holds no secrets. */
  sales?: SalesSettings;
  report?: ReportSettings;
  hcsLedger?: HcsLedgerSettings;
};

/** Parses and validates gateway settings; reports every invalid variable at once. */
export function loadConfig(env: Record<string, string | undefined>): GatewayConfig {
  const cleaned = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value !== ""),
  );
  // Hosting platforms (Railway, Render, …) tell the service where to listen with PORT.
  if (cleaned.X402_GATEWAY_PORT === undefined && cleaned.PORT !== undefined) {
    cleaned.X402_GATEWAY_PORT = cleaned.PORT;
  }
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`invalid gateway configuration: ${details}`);
  }
  const c = parsed.data;
  if (c.NFT_TOKEN_ID && !c.AGENT_ACCOUNT_ID) {
    throw new Error("invalid gateway configuration: NFT sales need AGENT_ACCOUNT_ID");
  }
  let inference: InferenceSettings | undefined;
  if (c.INFERENCE_URL) {
    const problems = [
      !c.AGENT_ACCOUNT_ID && "INFERENCE_URL needs AGENT_ACCOUNT_ID (the agent pays)",
      !c.INFERENCE_PAY_TO && "INFERENCE_URL needs INFERENCE_PAY_TO (the provider's account)",
      BigInt(c.INFERENCE_MAX_TINYBAR_PER_CALL) >= BigInt(c.REPORT_PRICE_TINYBAR) &&
        "INFERENCE_MAX_TINYBAR_PER_CALL must be below REPORT_PRICE_TINYBAR (each sale must cover its input)",
    ].filter(Boolean);
    if (problems.length) {
      throw new Error(`invalid gateway configuration: ${problems.join("; ")}`);
    }
    inference = {
      url: c.INFERENCE_URL,
      model: c.INFERENCE_MODEL,
      payTo: c.INFERENCE_PAY_TO ?? "",
      maxTinybarPerCall: BigInt(c.INFERENCE_MAX_TINYBAR_PER_CALL),
      dailyBudgetTinybar: BigInt(c.INFERENCE_DAILY_BUDGET_TINYBAR),
    };
  }
  let hcsLedger: HcsLedgerSettings | undefined;
  if (c.HCS_LEDGER_TOPIC_ID) {
    const problems = [
      !c.AGENT_ACCOUNT_ID && "HCS_LEDGER_TOPIC_ID needs AGENT_ACCOUNT_ID (the agent publishes)",
      !c.LEDGER_API_URL && "HCS_LEDGER_TOPIC_ID needs LEDGER_API_URL (the Go ledger API)",
    ].filter(Boolean);
    if (problems.length) {
      throw new Error(`invalid gateway configuration: ${problems.join("; ")}`);
    }
    hcsLedger = {
      topicId: c.HCS_LEDGER_TOPIC_ID,
      agentAccountId: c.AGENT_ACCOUNT_ID ?? "",
      apiUrl: (c.LEDGER_API_URL ?? "").replace(/\/+$/, ""),
      dailyLimit: c.HCS_LEDGER_DAILY_MESSAGES,
      intervalMs: c.HCS_LEDGER_INTERVAL_SECONDS * 1000,
    };
  }
  const sales: SalesSettings | undefined =
    c.NFT_TOKEN_ID && c.AGENT_ACCOUNT_ID
      ? {
          tokenId: c.NFT_TOKEN_ID,
          agentAccountId: c.AGENT_ACCOUNT_ID,
          priceTinybar: c.NFT_PRICE_TINYBAR,
          webOrigin: new URL(c.PUBLIC_WEB_ORIGIN).origin,
          ...(c.X402_ORDERS_FILE ? { ordersFile: c.X402_ORDERS_FILE } : {}),
        }
      : undefined;
  return {
    port: c.X402_GATEWAY_PORT,
    network: HEDERA_TESTNET,
    facilitatorUrl: c.X402_FACILITATOR_URL,
    payTo: c.X402_PAY_TO_ACCOUNT_ID,
    price: { asset: c.X402_PRICE_ASSET, amount: c.X402_PRICE_AMOUNT },
    maxTimeoutSeconds: c.X402_MAX_TIMEOUT_SECONDS,
    mirrorNodeUrl: c.HEDERA_MIRROR_NODE_URL,
    ...(c.X402_RECEIPTS_FILE ? { receiptsFile: c.X402_RECEIPTS_FILE } : {}),
    ...(c.X402_IDEMPOTENCY_FILE ? { idempotencyFile: c.X402_IDEMPOTENCY_FILE } : {}),
    ...(sales ? { sales } : {}),
    ...(hcsLedger ? { hcsLedger } : {}),
    ...(c.AGENT_ACCOUNT_ID
      ? {
          report: {
            agentAccountId: c.AGENT_ACCOUNT_ID,
            priceTinybar: c.REPORT_PRICE_TINYBAR,
            ...(inference ? { inference } : {}),
          },
        }
      : {}),
  };
}
