import { z } from "zod";

import { HBAR_ASSET, HEDERA_TESTNET, TESTNET_MIRROR_NODE_URL, isEntityId } from "./hedera.js";

const entityId = z.string().trim().refine(isEntityId, "must be a Hedera account id like 0.0.12345");
const atomicAmount = z
  .string()
  .trim()
  .regex(/^[1-9]\d*$/, "must be a positive integer in the asset's smallest unit");

const schema = z.object({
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
});

export type GatewayConfig = {
  port: number;
  network: typeof HEDERA_TESTNET;
  facilitatorUrl: string;
  payTo: string;
  price: { asset: string; amount: string };
  maxTimeoutSeconds: number;
  mirrorNodeUrl: string;
  receiptsFile?: string;
};

/** Parses and validates gateway settings; reports every invalid variable at once. */
export function loadConfig(env: Record<string, string | undefined>): GatewayConfig {
  const cleaned = Object.fromEntries(
    Object.entries(env).filter(([, value]) => value !== undefined && value !== ""),
  );
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`invalid gateway configuration: ${details}`);
  }
  const c = parsed.data;
  return {
    port: c.X402_GATEWAY_PORT,
    network: HEDERA_TESTNET,
    facilitatorUrl: c.X402_FACILITATOR_URL,
    payTo: c.X402_PAY_TO_ACCOUNT_ID,
    price: { asset: c.X402_PRICE_ASSET, amount: c.X402_PRICE_AMOUNT },
    maxTimeoutSeconds: c.X402_MAX_TIMEOUT_SECONDS,
    mirrorNodeUrl: c.HEDERA_MIRROR_NODE_URL,
    ...(c.X402_RECEIPTS_FILE ? { receiptsFile: c.X402_RECEIPTS_FILE } : {}),
  };
}
