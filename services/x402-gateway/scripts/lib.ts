/**
 * Shared helpers for the PoC C scripts. Keys are read from the environment
 * (`.env`, gitignored) and never printed.
 */
import { parseArgs } from "node:util";

import { x402Client } from "@x402/core/client";
import type { PaymentPayload } from "@x402/core/types";
import { createClientHederaSigner, inspectHederaTransaction, PrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";

import { HEDERA_TESTNET } from "../src/hedera.js";

export function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value)
    throw new Error(
      `${name} is not set. Copy services/x402-gateway/.env.example to .env and fill it in.`,
    );
  return value;
}

/** Parses a portal key: DER (`302…`), or raw hex with X402_BUYER_KEY_TYPE=ecdsa|ed25519. */
export function parsePrivateKey(raw: string, type = "ecdsa"): PrivateKey {
  const text = raw.replace(/^0x/, "");
  if (text.startsWith("302")) return PrivateKey.fromStringDer(text);
  if (type === "ed25519") return PrivateKey.fromStringED25519(text);
  if (type === "ecdsa") return PrivateKey.fromStringECDSA(text);
  throw new Error(`X402_BUYER_KEY_TYPE must be ecdsa or ed25519, got ${type}`);
}

export interface Buyer {
  accountId: string;
  client: x402Client;
  /** Payloads this client signed, in order (to inspect what it authorised). */
  signed: PaymentPayload[];
}

/**
 * x402 client for the buyer account, restricted to hedera:testnet and capped
 * at `maxAmount` atomic units of `asset` per payment.
 */
export function buyerClient(asset: string, maxAmount: string): Buyer {
  const accountId = requireEnv("X402_BUYER_ACCOUNT_ID");
  const key = parsePrivateKey(
    requireEnv("X402_BUYER_PRIVATE_KEY"),
    process.env.X402_BUYER_KEY_TYPE?.trim().toLowerCase(),
  );
  const signer = createClientHederaSigner(accountId, key, { network: HEDERA_TESTNET });
  const signed: PaymentPayload[] = [];
  const client = new x402Client()
    .register(HEDERA_TESTNET, new ExactHederaScheme(signer))
    .setSpendControls({
      maxAmountPerPayment: false,
      allowedAssets: [{ network: HEDERA_TESTNET, asset, maxAmountPerPayment: maxAmount }],
    })
    .onAfterPaymentCreation(async ({ paymentPayload }) => {
      signed.push(paymentPayload);
    });
  return { accountId, client, signed };
}

/** Hedera transaction id inside a signed payload (before submission). */
export function signedTransactionId(payload: PaymentPayload): string | undefined {
  const transaction = (payload.payload as { transaction?: unknown }).transaction;
  return typeof transaction === "string"
    ? inspectHederaTransaction(transaction).transactionId
    : undefined;
}

export const DEFAULT_URL = "http://localhost:8402/api/v1/poc/report";

export function cliArgs() {
  return parseArgs({
    options: {
      url: { type: "string", default: DEFAULT_URL },
      asset: { type: "string", default: "0.0.0" },
      "max-amount": { type: "string", default: "1000000" },
      "idempotency-key": { type: "string" },
      "no-verify": { type: "boolean", default: false },
    },
    allowPositionals: true,
  }).values;
}
