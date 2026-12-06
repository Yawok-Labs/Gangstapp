/**
 * Creates the HCS topic where the agent publishes its ledger (ADR 0009).
 *
 *   pnpm hcs:topic --dry-run   # check everything, submit nothing
 *   pnpm hcs:topic             # create it (one-off, paid by the agent: setup cost)
 *
 * The topic has no admin key, so nobody can delete or change it, and its
 * submit key is the agent's key, so only the agent can write to it.
 * Then set HCS_LEDGER_TOPIC_ID in .env and fly.toml. Testnet only.
 */
import { parseArgs } from "node:util";

import { AccountId, Client, Hbar, TopicCreateTransaction } from "@hiero-ledger/sdk";

import { HCS_LEDGER_MEMO } from "../src/hcs/topicSink.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const args = parseArgs({
  options: { "dry-run": { type: "boolean", default: false } },
}).values;

const agentId = requireEnv("AGENT_ACCOUNT_ID");
const agentKey = parsePrivateKey(
  requireEnv("AGENT_PRIVATE_KEY"),
  process.env.AGENT_KEY_TYPE?.trim().toLowerCase(),
);
const existing = process.env.HCS_LEDGER_TOPIC_ID?.trim();
if (existing) {
  console.log(`HCS_LEDGER_TOPIC_ID is already set (${existing}); not creating another topic.`);
  process.exit(0);
}
const memo = `${HCS_LEDGER_MEMO} of agent ${agentId}`;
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
  console.log("Next: set HCS_LEDGER_TOPIC_ID in .env and fly.toml.");
} finally {
  client.close();
}
