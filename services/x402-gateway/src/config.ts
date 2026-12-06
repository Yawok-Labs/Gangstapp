import { z } from "zod";

import { HBAR_ASSET, HEDERA_TESTNET, TESTNET_MIRROR_NODE_URL, isEntityId } from "./hedera.js";
import type { FamilyAgentId } from "./family/agents.js";
import type { TreasuryPolicy } from "./family/treasury.js";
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
  /** Which family agent signs the HCS ledger (its key must be the topic's submit key). */
  HCS_LEDGER_PUBLISHER: z.enum(["ottavio", "lenny"]).default("ottavio"),
  // --- The family (ADR 0011): each agent has its own account ---
  AUGUSTO_ACCOUNT_ID: entityId.optional(),
  LENNY_ACCOUNT_ID: entityId.optional(),
  FIORE_ACCOUNT_ID: entityId.optional(),
  /** SHA-256 (hex) of the operator key; enables pause and commission endpoints. */
  OPERATOR_KEY_SHA256: z
    .string()
    .trim()
    .regex(/^[0-9a-f]{64}$/, "must be the hex SHA-256 of the operator key")
    .optional(),
  FAMILY_STATE_FILE: z.string().trim().min(1).optional(),
  COMMISSIONS_FILE: z.string().trim().min(1).optional(),
  FIORE_MAX_TINYBAR_PER_JOB: atomicAmount.default("8000000"),
  FIORE_DAILY_BUDGET_TINYBAR: atomicAmount.default("100000000"),
  TREASURY_MIN_TINYBAR: atomicAmount.default("300000000"),
  TREASURY_TARGET_TINYBAR: atomicAmount.default("800000000"),
  TREASURY_DAILY_LIMIT_TINYBAR: atomicAmount.default("2000000000"),
  TREASURY_RESERVE_TINYBAR: atomicAmount.default("1000000000"),
  TREASURY_INTERVAL_SECONDS: z.coerce.number().int().min(30).max(86400).default(300),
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

/** Ledger published on HCS by a family agent (enabled with HCS_LEDGER_TOPIC_ID). */
export interface HcsLedgerSettings {
  topicId: string;
  publisher: FamilyAgentId;
  /** The publisher's account (it signs and pays). */
  agentAccountId: string;
  /** Every family account whose ledger is published. */
  accounts: string[];
  apiUrl: string;
  dailyLimit: number;
  intervalMs: number;
}

export interface FamilySettings {
  accounts: Partial<Record<FamilyAgentId, string>>;
  operatorKeySha256?: string;
  stateFile?: string;
  commissionsFile?: string;
  ledgerApiUrl?: string;
  procurement?: { maxTinybarPerJob: bigint; dailyBudgetTinybar: bigint };
  treasury?: TreasuryPolicy & { intervalMs: number };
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
  family: FamilySettings;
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
  const accounts: Partial<Record<FamilyAgentId, string>> = {
    ...(c.AUGUSTO_ACCOUNT_ID ? { augusto: c.AUGUSTO_ACCOUNT_ID } : {}),
    ...(c.AGENT_ACCOUNT_ID ? { ottavio: c.AGENT_ACCOUNT_ID } : {}),
    ...(c.LENNY_ACCOUNT_ID ? { lenny: c.LENNY_ACCOUNT_ID } : {}),
    ...(c.FIORE_ACCOUNT_ID ? { fiore: c.FIORE_ACCOUNT_ID } : {}),
  };
  const ledgerApiUrl = c.LEDGER_API_URL?.replace(/\/+$/, "");
  let hcsLedger: HcsLedgerSettings | undefined;
  if (c.HCS_LEDGER_TOPIC_ID) {
    const publisherAccount = accounts[c.HCS_LEDGER_PUBLISHER];
    const problems = [
      !publisherAccount &&
        `HCS_LEDGER_TOPIC_ID needs the account of its publisher (${c.HCS_LEDGER_PUBLISHER})`,
      !c.LEDGER_API_URL && "HCS_LEDGER_TOPIC_ID needs LEDGER_API_URL (the Go ledger API)",
    ].filter(Boolean);
    if (problems.length) {
      throw new Error(`invalid gateway configuration: ${problems.join("; ")}`);
    }
    hcsLedger = {
      topicId: c.HCS_LEDGER_TOPIC_ID,
      publisher: c.HCS_LEDGER_PUBLISHER,
      agentAccountId: publisherAccount ?? "",
      accounts: Object.values(accounts),
      apiUrl: ledgerApiUrl ?? "",
      dailyLimit: c.HCS_LEDGER_DAILY_MESSAGES,
      intervalMs: c.HCS_LEDGER_INTERVAL_SECONDS * 1000,
    };
  }
  if (c.FIORE_ACCOUNT_ID && (!c.INFERENCE_URL || !c.INFERENCE_PAY_TO || !ledgerApiUrl)) {
    throw new Error(
      "invalid gateway configuration: FIORE_ACCOUNT_ID needs INFERENCE_URL, INFERENCE_PAY_TO and LEDGER_API_URL (Fiore buys a books review)",
    );
  }
  const family: FamilySettings = {
    accounts,
    ...(c.OPERATOR_KEY_SHA256 ? { operatorKeySha256: c.OPERATOR_KEY_SHA256 } : {}),
    ...(c.FAMILY_STATE_FILE ? { stateFile: c.FAMILY_STATE_FILE } : {}),
    ...(c.COMMISSIONS_FILE ? { commissionsFile: c.COMMISSIONS_FILE } : {}),
    ...(ledgerApiUrl ? { ledgerApiUrl } : {}),
    ...(c.FIORE_ACCOUNT_ID
      ? {
          procurement: {
            maxTinybarPerJob: BigInt(c.FIORE_MAX_TINYBAR_PER_JOB),
            dailyBudgetTinybar: BigInt(c.FIORE_DAILY_BUDGET_TINYBAR),
          },
        }
      : {}),
    ...(c.AUGUSTO_ACCOUNT_ID
      ? {
          treasury: {
            minTinybar: BigInt(c.TREASURY_MIN_TINYBAR),
            targetTinybar: BigInt(c.TREASURY_TARGET_TINYBAR),
            dailyLimitTinybar: BigInt(c.TREASURY_DAILY_LIMIT_TINYBAR),
            reserveTinybar: BigInt(c.TREASURY_RESERVE_TINYBAR),
            intervalMs: c.TREASURY_INTERVAL_SECONDS * 1000,
          },
        }
      : {}),
  };
  if (family.treasury && family.treasury.targetTinybar <= family.treasury.minTinybar) {
    throw new Error(
      "invalid gateway configuration: TREASURY_TARGET_TINYBAR must be above TREASURY_MIN_TINYBAR",
    );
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
    family,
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
