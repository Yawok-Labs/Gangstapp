/**
 * Proves a retry is not charged twice: pays the same URL twice with one
 * Idempotency-Key, then checks that both responses carry the same settlement
 * and that the second signed transaction never reached the Mirror Node.
 *
 *   pnpm poc:retry-check [--url URL] [--max-amount 1000000]
 */
import { randomUUID } from "node:crypto";

import { decodePaymentResponseHeader } from "@x402/core/http";
import { wrapFetchWithPayment } from "@x402/fetch";

import { TESTNET_MIRROR_NODE_URL } from "../src/hedera.js";
import { fetchMirrorTransaction } from "../src/mirror.js";

import { buyerClient, cliArgs, signedTransactionId } from "./lib.js";

const args = cliArgs();
const buyer = buyerClient(args.asset, args["max-amount"]);
const pay = wrapFetchWithPayment(fetch, buyer.client);
const key = args["idempotency-key"] ?? randomUUID();
const mirror = { baseUrl: process.env.HEDERA_MIRROR_NODE_URL ?? TESTNET_MIRROR_NODE_URL };

async function attempt(label: string) {
  const response = await pay(args.url, { headers: { "Idempotency-Key": key } });
  const header = response.headers.get("PAYMENT-RESPONSE");
  const settlement = header ? decodePaymentResponseHeader(header) : undefined;
  console.log(`${label}: HTTP ${response.status}, settlement ${settlement?.transaction ?? "none"}`);
  return { status: response.status, body: await response.text(), settlement };
}

const first = await attempt("first ");
const retry = await attempt("retry ");

const failures: string[] = [];
if (first.status !== 200 || !first.settlement?.success)
  failures.push("first request was not paid successfully");
if (retry.status !== 200) failures.push(`retry returned HTTP ${retry.status}`);
if (retry.settlement?.transaction !== first.settlement?.transaction)
  failures.push("retry returned a different settlement");
if (retry.body !== first.body) failures.push("retry returned a different body");

const unsubmitted = buyer.signed[1] ? signedTransactionId(buyer.signed[1]) : undefined;
if (unsubmitted && unsubmitted !== first.settlement?.transaction) {
  try {
    await fetchMirrorTransaction(unsubmitted, { ...mirror, timeoutMs: 15_000 });
    failures.push(`second signed transaction ${unsubmitted} was submitted on-chain`);
  } catch {
    console.log(
      `second signed transaction ${unsubmitted} not on the mirror node after 15s: not charged`,
    );
  }
}

if (failures.length) {
  console.error(`FAIL\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log("PASS: one charge for two requests");
