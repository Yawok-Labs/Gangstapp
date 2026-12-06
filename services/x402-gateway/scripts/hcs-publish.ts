/**
 * One pass of the HCS ledger publisher (the gateway runs it every minute).
 *
 *   pnpm hcs:publish
 *
 * Reads the agent's ledger from LEDGER_API_URL and publishes the transactions
 * that are not on HCS_LEDGER_TOPIC_ID yet. The topic is the cursor, so running
 * it next to the deployed gateway does not duplicate messages. Testnet only.
 */
import { LedgerPublisher, topicCursor } from "../src/hcs/ledgerPublisher.js";
import { hederaTopicSink } from "../src/hcs/topicSink.js";
import { TESTNET_MIRROR_NODE_URL } from "../src/hedera.js";
import { jsonLogger } from "../src/logger.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const agentId = requireEnv("AGENT_ACCOUNT_ID");
const topicId = requireEnv("HCS_LEDGER_TOPIC_ID");
const apiUrl = (process.env.LEDGER_API_URL?.trim() || "https://gangstapp-api.fly.dev").replace(
  /\/+$/,
  "",
);
const agentKey = parsePrivateKey(
  requireEnv("AGENT_PRIVATE_KEY"),
  process.env.AGENT_KEY_TYPE?.trim().toLowerCase(),
);

const sent = await new LedgerPublisher({
  apiUrl,
  agentAccountId: agentId,
  sink: hederaTopicSink(agentId, agentKey, topicId),
  logger: jsonLogger(),
  dailyLimit: 200,
  cursor: topicCursor(TESTNET_MIRROR_NODE_URL, topicId),
}).publishOnce();
console.log(`Published ${sent} message(s): https://hashscan.io/testnet/topic/${topicId}`);
process.exit(0);
