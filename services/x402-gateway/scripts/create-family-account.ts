/**
 * Creates the Hedera TESTNET account of one family agent (ADR 0011), funded
 * from the team's buyer test account, and stores its id and key in the root
 * .env as <AGENT>_ACCOUNT_ID / <AGENT>_PRIVATE_KEY / <AGENT>_KEY_TYPE.
 *
 *   pnpm family:create-account --agent lenny --initial-hbar 10
 *
 * The key is written to .env BEFORE the transaction is submitted, so it is
 * never lost, and it is never printed. The funding is capital from the team,
 * not revenue (CLAUDE.md §5). Refuses to replace an existing account.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { AccountCreateTransaction, AccountId, Client, Hbar, PrivateKey } from "@hiero-ledger/sdk";

import { FAMILY_AGENTS, type FamilyAgentId, familyEnvPrefix } from "../src/family/agents.js";
import { hashscanTransactionUrl } from "../src/hedera.js";

import { parsePrivateKey, requireEnv, setEnv } from "./lib.js";

const ENV_FILE = path.resolve(import.meta.dirname, "../../../.env");

const { values } = parseArgs({
  options: {
    agent: { type: "string" },
    "initial-hbar": { type: "string", default: "10" },
  },
});
const agent = values.agent as FamilyAgentId | undefined;
if (!agent || !FAMILY_AGENTS.some((a) => a.id === agent && a.id !== "ottavio")) {
  throw new Error("--agent must be augusto, lenny or fiore (ottavio already has its account)");
}
const initialHbar = Number(values["initial-hbar"]);
if (!Number.isFinite(initialHbar) || initialHbar <= 0 || initialHbar > 50)
  throw new Error("--initial-hbar must be between 0 and 50");

const prefix = familyEnvPrefix(agent);
const existing = process.env[`${prefix}_ACCOUNT_ID`]?.trim();
if (existing && existing !== "pending")
  throw new Error(`${prefix}_ACCOUNT_ID is already ${existing}; refusing to replace it`);

const buyerId = requireEnv("X402_BUYER_ACCOUNT_ID");
const buyerKey = parsePrivateKey(
  requireEnv("X402_BUYER_PRIVATE_KEY"),
  process.env.X402_BUYER_KEY_TYPE?.trim().toLowerCase(),
);

// 1. Generate and persist the key first.
const key = PrivateKey.generateECDSA();
let env = readFileSync(ENV_FILE, "utf8");
env = setEnv(env, `${prefix}_ACCOUNT_ID`, "pending");
env = setEnv(env, `${prefix}_PRIVATE_KEY`, key.toStringDer());
env = setEnv(env, `${prefix}_KEY_TYPE`, "ECDSA");
writeFileSync(ENV_FILE, env);
console.log(`✓ new ECDSA key saved to .env (${prefix}_PRIVATE_KEY)`);

// 2. Create the account, paid and funded by the team's buyer test account.
const client = Client.forTestnet().setOperator(AccountId.fromString(buyerId), buyerKey);
try {
  const response = await new AccountCreateTransaction()
    .setKeyWithoutAlias(key.publicKey)
    .setInitialBalance(new Hbar(initialHbar))
    .setAccountMemo(`Gangstapp family agent: ${agent} (testnet)`)
    .execute(client);
  const receipt = await response.getReceipt(client);
  const accountId = receipt.accountId?.toString();
  if (!accountId) throw new Error("account creation returned no account id");
  writeFileSync(
    ENV_FILE,
    setEnv(readFileSync(ENV_FILE, "utf8"), `${prefix}_ACCOUNT_ID`, accountId),
  );
  console.log(
    `✓ ${agent}: account ${accountId} created with ${initialHbar} ℏ (funding, not revenue)`,
  );
  console.log(`  ${hashscanTransactionUrl(response.transactionId.toString())}`);
} finally {
  client.close();
}
