/**
 * Creates the HCS topic where the agent publishes its ledger (ADR 0009).
 *
 *   pnpm hcs:topic --agent lenny --dry-run   # check everything, submit nothing
 *   pnpm hcs:topic --agent lenny             # create it (one-off setup cost, paid by that agent)
 *
 * The topic has no admin key, so nobody can delete or change it, and its
 * submit key is the publishing agent's key, so only that agent can write to
 * it. Lenny (the Accountant) publishes the whole family's books (ADR 0011).
 * Then set HCS_LEDGER_TOPIC_ID in .env and fly.toml. Testnet only.
 */
import { parseArgs } from "node:util";

import { AccountId, Client, Hbar, TopicCreateTransaction } from "@hiero-ledger/sdk";

import { familyEnvPrefix } from "../src/family/agents.js";
import { HCS_LEDGER_MEMO } from "../src/hcs/topicSink.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const args = parseArgs({
  options: {
    "dry-run": { type: "boolean", default: false },
    agent: { type: "string", default: "lenny" },
  },
}).values;
const publisher = args.agent;
if (publisher !== "lenny" && publisher !== "ottavio")
  throw new Error("--agent must be lenny or ottavio");

const prefix = familyEnvPrefix(publisher);
const agentId = requireEnv(`${prefix}_ACCOUNT_ID`);
const agentKey = parsePrivateKey(
  requireEnv(`${prefix}_PRIVATE_KEY`),
  process.env[`${prefix}_KEY_TYPE`]?.trim().toLowerCase(),
);
const memo =
  publisher === "lenny"
    ? `${HCS_LEDGER_MEMO} of the Gangstapp family (publisher ${agentId})`
    : `${HCS_LEDGER_MEMO} of agent ${agentId}`;
if (args["dry-run"]) {
  console.log(`Dry run: would create topic "${memo}" with submit key = agent key, no admin key.`);
  process.exit(0);
}

const client = Client.forTestnet().setOperator(AccountId.fromString(agentId), agentKey);
client.setDefaultMaxTransactionFee(new Hbar(2));
try {
  const response = await new TopicCreateTransaction()
    .setTopicMemo(memo)
    .setSubmitKey(agentKey.publicKey)
    .execute(client);
  const receipt = await response.getReceipt(client);
  const topicId = receipt.topicId?.toString();
  console.log(`Topic created: ${topicId}`);
  console.log(
    `Transaction:   https://hashscan.io/testnet/transaction/${response.transactionId.toString()}`,
  );
  console.log(`Topic:         https://hashscan.io/testnet/topic/${topicId}`);
  console.log("Next: set HCS_LEDGER_TOPIC_ID (and HCS_LEDGER_PUBLISHER) in fly.toml.");
} finally {
  client.close();
}
