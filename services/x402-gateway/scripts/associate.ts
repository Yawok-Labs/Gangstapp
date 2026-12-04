/**
 * Associates the buyer account with an HTS token (e.g. testnet USDC
 * 0.0.429274) so it can pay in that token. HBAR needs no association.
 * The receiving account must be associated too: do it from the portal or
 * HashPack, since this PoC never holds the seller's key.
 *
 *   pnpm poc:associate [--token 0.0.429274]
 */
import { parseArgs } from "node:util";

import { AccountId, Client, TokenAssociateTransaction, TokenId } from "@x402/hedera";

import { hashscanTransactionUrl, TESTNET_USDC } from "../src/hedera.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const { values } = parseArgs({ options: { token: { type: "string", default: TESTNET_USDC } } });

const accountId = AccountId.fromString(requireEnv("X402_BUYER_ACCOUNT_ID"));
const key = parsePrivateKey(
  requireEnv("X402_BUYER_PRIVATE_KEY"),
  process.env.X402_BUYER_KEY_TYPE?.trim().toLowerCase(),
);
const client = Client.forTestnet().setOperator(accountId, key);

try {
  const response = await new TokenAssociateTransaction()
    .setAccountId(accountId)
    .setTokenIds([TokenId.fromString(values.token)])
    .execute(client);
  const receipt = await response.getReceipt(client);
  console.log(
    `associate ${accountId.toString()} with ${values.token}: ${receipt.status.toString()}`,
  );
  console.log(`HashScan: ${hashscanTransactionUrl(response.transactionId.toString())}`);
} finally {
  client.close();
}
