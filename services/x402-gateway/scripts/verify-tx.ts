/**
 * Checks a transaction on the Mirror Node against an expected transfer.
 *
 *   pnpm poc:verify-tx <transactionId> --pay-to 0.0.x --amount 1000000 [--asset 0.0.0] [--payer 0.0.y]
 */
import { parseArgs } from "node:util";

import { hashscanTransactionUrl, TESTNET_MIRROR_NODE_URL } from "../src/hedera.js";
import { checkTransfer, fetchMirrorTransaction } from "../src/mirror.js";

const { values, positionals } = parseArgs({
  options: {
    "pay-to": { type: "string" },
    amount: { type: "string" },
    asset: { type: "string", default: "0.0.0" },
    payer: { type: "string" },
  },
  allowPositionals: true,
});

const [transactionId] = positionals;
const payTo = values["pay-to"];
if (!transactionId || !payTo || !values.amount) {
  console.error(
    "usage: pnpm poc:verify-tx <transactionId> --pay-to 0.0.x --amount N [--asset 0.0.0] [--payer 0.0.y]",
  );
  process.exit(2);
}

const transaction = await fetchMirrorTransaction(transactionId, {
  baseUrl: process.env.HEDERA_MIRROR_NODE_URL ?? TESTNET_MIRROR_NODE_URL,
});
const check = checkTransfer(transaction, {
  payTo,
  asset: values.asset,
  amount: values.amount,
  ...(values.payer ? { payer: values.payer } : {}),
});
console.log(JSON.stringify({ ...check, hashscan: hashscanTransactionUrl(transactionId) }, null, 2));
process.exit(check.ok ? 0 : 1);
