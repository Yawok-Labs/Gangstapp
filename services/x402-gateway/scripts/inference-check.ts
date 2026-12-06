/**
 * Live check of the agent's inference purchase (testnet, costs ~0.06 HBAR):
 * builds the report of the agent's own account and buys its AI summary from
 * Rhizo, paid from the agent's account. Prints the summary and the payment,
 * never the key.
 *
 *   pnpm poc:inference
 */
import { loadConfig } from "../src/config.js";
import { rhizoSummarizer } from "../src/inference/summary.js";
import { jsonLogger } from "../src/logger.js";
import { buildAccountReport, mirrorAccountDataSource } from "../src/reports/accountHealth.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

const RHIZO = {
  INFERENCE_URL: "https://api.rhizo.reza.dev/v1/chat/completions",
  INFERENCE_PAY_TO: "0.0.11716689",
};

const config = loadConfig({ ...RHIZO, ...process.env });
const inference = config.report?.inference;
if (!config.report || !inference) throw new Error("set AGENT_ACCOUNT_ID in .env");

const agentKey = parsePrivateKey(
  requireEnv("AGENT_PRIVATE_KEY"),
  process.env.AGENT_KEY_TYPE?.toLowerCase(),
);
const data = await mirrorAccountDataSource(config.mirrorNodeUrl).load(config.report.agentAccountId);
if (!data) throw new Error("agent account not found");
const report = buildAccountReport(data, {
  network: config.network,
  mirrorNodeUrl: config.mirrorNodeUrl,
});

const summarizer = rhizoSummarizer({
  settings: inference,
  agentAccountId: config.report.agentAccountId,
  agentKey,
  logger: jsonLogger(),
});
const started = Date.now();
const summary = await summarizer.summarize(report);
console.log(JSON.stringify({ seconds: (Date.now() - started) / 1000, summary }, null, 2));
if (summary.status !== "ok") process.exitCode = 1;
