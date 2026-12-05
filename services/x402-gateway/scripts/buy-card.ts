/**
 * Buys one Agent Card from a Gangstapp gateway with the buyer account, end to
 * end: free eligibility check → x402 payment → poll the order until the NFT
 * is delivered (or refunded). Also a reference client for other teams.
 *
 *   pnpm nft:buy --serial 1 [--gateway http://localhost:8402] [--max-amount 100000000]
 */
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";

import { decodePaymentResponseHeader } from "@x402/core/http";
import { wrapFetchWithPayment } from "@x402/fetch";

import { hashscanTransactionUrl } from "../src/hedera.js";

import { buyerClient } from "./lib.js";

const { values } = parseArgs({
  options: {
    serial: { type: "string" },
    gateway: { type: "string", default: "http://localhost:8402" },
    "max-amount": { type: "string", default: "100000000" },
  },
});
if (!values.serial || !/^\d+$/.test(values.serial)) {
  console.error("usage: pnpm nft:buy --serial <card number> [--gateway URL]");
  process.exit(2);
}
const base = values.gateway.replace(/\/$/, "");
const buyer = buyerClient("0.0.0", values["max-amount"]);

const eligibility = (await (
  await fetch(`${base}/api/v1/nft/cards/${values.serial}/eligibility?buyer=${buyer.accountId}`)
).json()) as { eligible?: boolean; refusal?: { code: string; message: string } };
console.log("eligibility", eligibility);
if (!eligibility.eligible) process.exit(1);

const pay = wrapFetchWithPayment(fetch, buyer.client);
const response = await pay(`${base}/api/v1/nft/cards/${values.serial}/purchase`, {
  method: "POST",
  headers: { "Idempotency-Key": randomUUID() },
});
const body = (await response.json()) as { order?: { id: string }; statusUrl?: string };
console.log(`HTTP ${response.status}`, body);
const header = response.headers.get("PAYMENT-RESPONSE");
if (header) {
  const settlement = decodePaymentResponseHeader(header);
  console.log(
    `payment ${settlement.success ? "settled" : "FAILED"}: ${hashscanTransactionUrl(settlement.transaction)}`,
  );
}
if (response.status !== 202 || !body.statusUrl) process.exit(1);

const final = new Set([
  "delivered",
  "refunded",
  "delivery_failed",
  "payment_unconfirmed",
  "cancelled",
]);
for (let i = 0; i < 60; i++) {
  const order = (await (await fetch(`${base}${body.statusUrl}`)).json()) as {
    status: string;
    delivery?: { hashscanUrl: string };
    refund?: { hashscanUrl: string };
  };
  if (final.has(order.status)) {
    console.log("order", order);
    process.exit(order.status === "delivered" ? 0 : 1);
  }
  await new Promise((resolve) => setTimeout(resolve, 2_000));
}
console.error("order did not finish within 2 minutes");
process.exit(1);
