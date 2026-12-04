import { appendFile } from "node:fs/promises";

import { hashscanTransactionUrl } from "./hedera.js";
import type { Logger } from "./logger.js";

/**
 * Evidence of one settled payment. This is what Go's ledger will ingest later
 * (CLAUDE.md §5); the gateway itself does not decide whether it is revenue.
 */
export interface PaymentReceipt {
  kind: "x402.settlement";
  network: string;
  transactionId: string;
  hashscanUrl: string;
  payer: string;
  payTo: string;
  asset: string;
  amount: string;
  resource: string;
  idempotencyKey?: string;
  settledAt: string;
}

export interface ReceiptSink {
  record(receipt: PaymentReceipt): Promise<void>;
}

export function buildReceipt(
  input: Omit<PaymentReceipt, "kind" | "hashscanUrl" | "settledAt">,
  now = new Date(),
): PaymentReceipt {
  return {
    kind: "x402.settlement",
    ...input,
    hashscanUrl: hashscanTransactionUrl(input.transactionId),
    settledAt: now.toISOString(),
  };
}

/** Logs every receipt and, when a path is given, appends it to a JSONL file. */
export function receiptSink(logger: Logger, file?: string): ReceiptSink {
  return {
    async record(receipt) {
      logger.log("info", "payment settled", { receipt });
      if (file) await appendFile(file, `${JSON.stringify(receipt)}\n`, "utf8");
    },
  };
}
