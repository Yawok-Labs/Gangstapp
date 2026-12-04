/**
 * Pays an x402-protected URL from the buyer account and verifies the
 * settlement on the Mirror Node. Works against this gateway or any other
 * team's hedera:testnet x402 service (outbound purchase).
 *
 *   pnpm poc:pay [--url URL] [--asset 0.0.0] [--max-amount 1000000] [--idempotency-key K] [--no-verify]
 */
import { randomUUID } from "node:crypto";

import { decodePaymentResponseHeader } from "@x402/core/http";
import { wrapFetchWithPayment } from "@x402/fetch";

import { hashscanTransactionUrl, TESTNET_MIRROR_NODE_URL } from "../src/hedera.js";
import { checkTransfer, fetchMirrorTransaction } from "../src/mirror.js";

import { buyerClient, cliArgs } from "./lib.js";

const args = cliArgs();
const buyer = buyerClient(args.asset, args["max-amount"]);
const idempotencyKey = args["idempotency-key"] ?? randomUUID();
const pay = wrapFetchWithPayment(fetch, buyer.client);

console.log(
  `buyer ${buyer.accountId} → ${args.url} (cap ${args["max-amount"]} of ${args.asset}, Idempotency-Key ${idempotencyKey})`,
);
const response = await pay(args.url, { headers: { "Idempotency-Key": idempotencyKey } });
console.log(`HTTP ${response.status}`);
console.log(await response.text());

const header = response.headers.get("PAYMENT-RESPONSE");
if (!header) {
  console.error("no PAYMENT-RESPONSE header: nothing was settled");
  process.exit(1);
}
const settlement = decodePaymentResponseHeader(header);
console.log("settlement", settlement);
if (!settlement.success) process.exit(1);
console.log(`HashScan: ${hashscanTransactionUrl(settlement.transaction)}`);

const accepted = buyer.signed.at(-1)?.accepted;
if (args["no-verify"] || !accepted) process.exit(0);

const transaction = await fetchMirrorTransaction(settlement.transaction, {
  baseUrl: process.env.HEDERA_MIRROR_NODE_URL ?? TESTNET_MIRROR_NODE_URL,
});
const check = checkTransfer(transaction, {
  payTo: accepted.payTo,
  asset: accepted.asset,
  amount: accepted.amount,
  payer: buyer.accountId,
});
console.log(
  check.ok ? "mirror node: VERIFIED" : `mirror node: MISMATCH\n- ${check.problems.join("\n- ")}`,
);
console.log(`consensus ${transaction.consensus_timestamp}, result ${transaction.result}`);
process.exit(check.ok ? 0 : 1);
