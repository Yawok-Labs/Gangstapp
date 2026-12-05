/**
 * Creates the agent's own Hedera TESTNET account, funded from the buyer test
 * account, and stores its id and key in the root .env (never printed).
 *
 *   pnpm agent:create-account [--initial-hbar 100]
 *
 * The key is written to .env BEFORE the transaction is submitted, so it can
 * never be lost if the process dies halfway. The funding is a capital
 * movement from the team's own account, not revenue (CLAUDE.md §5).
 *
 * Refuses to overwrite an AGENT_ACCOUNT_ID that is already a separate account.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { AccountCreateTransaction, AccountId, Client, Hbar, PrivateKey } from "@hiero-ledger/sdk";

import { hashscanTransactionUrl } from "../src/hedera.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const ENV_FILE = path.resolve(import.meta.dirname, "../../../.env");

const { values } = parseArgs({ options: { "initial-hbar": { type: "string", default: "100" } } });
const initialHbar = Number(values["initial-hbar"]);
if (!Number.isFinite(initialHbar) || initialHbar <= 0 || initialHbar > 500)
  throw new Error("--initial-hbar must be between 0 and 500");

/** Sets KEY=value in .env text, replacing the existing line or appending one. */
export function setEnv(text: string, key: string, value: string): string {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^${key}=.*$`, "m");
  return pattern.test(text)
    ? text.replace(pattern, line)
    : `${text.replace(/\n*$/, "\n")}${line}\n`;
}

const buyerId = requireEnv("X402_BUYER_ACCOUNT_ID");
const currentAgent = process.env.AGENT_ACCOUNT_ID?.trim();
if (currentAgent && currentAgent !== buyerId && currentAgent !== "pending")
  throw new Error(`AGENT_ACCOUNT_ID is already ${currentAgent}; refusing to replace it`);

const buyerKey = parsePrivateKey(
  requireEnv("X402_BUYER_PRIVATE_KEY"),
  process.env.X402_BUYER_KEY_TYPE?.trim().toLowerCase(),
);

// 1. Generate and persist the key first.
const agentKey = PrivateKey.generateECDSA();
let env = readFileSync(ENV_FILE, "utf8");
env = setEnv(env, "AGENT_ACCOUNT_ID", "pending");
env = setEnv(env, "AGENT_PRIVATE_KEY", agentKey.toStringDer());
env = setEnv(env, "AGENT_KEY_TYPE", "ECDSA");
writeFileSync(ENV_FILE, env);
console.log("✓ new ECDSA key saved to .env (AGENT_PRIVATE_KEY)");

// 2. Create the account, paid and funded by the buyer test account.
const client = Client.forTestnet().setOperator(AccountId.fromString(buyerId), buyerKey);
try {
  const response = await new AccountCreateTransaction()
    .setKeyWithoutAlias(agentKey.publicKey)
    .setInitialBalance(new Hbar(initialHbar))
    .setAccountMemo("Gangstapp agent (testnet)")
    .execute(client);
  const receipt = await response.getReceipt(client);
  const accountId = receipt.accountId?.toString();
  if (!accountId) throw new Error("account creation returned no account id");

  writeFileSync(ENV_FILE, setEnv(readFileSync(ENV_FILE, "utf8"), "AGENT_ACCOUNT_ID", accountId));
  console.log(`✓ agent account ${accountId} created with ${initialHbar} ℏ (funding, not revenue)`);
  console.log(`  ${hashscanTransactionUrl(response.transactionId.toString())}`);
  console.log(`  https://hashscan.io/testnet/account/${accountId}`);
} finally {
  client.close();
}
