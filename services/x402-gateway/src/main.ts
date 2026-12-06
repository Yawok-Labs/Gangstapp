import { serve } from "@hono/node-server";
import { HTTPFacilitatorClient } from "@x402/core/server";

import { createGateway } from "./app.js";
import { loadConfig } from "./config.js";
import { FileIdempotencyStore, MemoryIdempotencyStore } from "./idempotency.js";
import { LedgerPublisher, topicCursor } from "./hcs/ledgerPublisher.js";
import { hederaTopicSink } from "./hcs/topicSink.js";
import { rhizoSummarizer } from "./inference/summary.js";
import { jsonLogger } from "./logger.js";
import { parsePrivateKey } from "./keys.js";
import { receiptSink } from "./receipts.js";
import { assertKeyControlsAccount, createSalesServices } from "./sales/setup.js";
import { assertWritableFile } from "./storage.js";

const logger = jsonLogger();

try {
  const config = loadConfig(process.env);
  for (const file of [config.receiptsFile, config.sales?.ordersFile, config.idempotencyFile]) {
    if (file) await assertWritableFile(file);
  }

  // The agent's key signs card deliveries, its own input purchases and its HCS ledger.
  const inference = config.report?.inference;
  const hcsLedger = config.hcsLedger;
  let agentKey;
  if (config.sales || inference || hcsLedger) {
    const rawKey = process.env.AGENT_PRIVATE_KEY;
    if (!rawKey)
      throw new Error(
        "NFT sales, inference and the HCS ledger need AGENT_PRIVATE_KEY (hosting secret)",
      );
    agentKey = parsePrivateKey(rawKey, process.env.AGENT_KEY_TYPE?.toLowerCase());
    const agentAccountId =
      config.sales?.agentAccountId ??
      config.report?.agentAccountId ??
      hcsLedger?.agentAccountId ??
      "";
    await assertKeyControlsAccount(config.mirrorNodeUrl, agentAccountId, agentKey);
  }

  let sales;
  if (config.sales && agentKey) {
    sales = createSalesServices(config.sales, config.mirrorNodeUrl, agentKey, logger);
    sales.delivery.resume();
  }
  const reportSummarizer =
    inference && agentKey && config.report
      ? rhizoSummarizer({
          settings: inference,
          agentAccountId: config.report.agentAccountId,
          agentKey,
          logger,
        })
      : undefined;

  const app = await createGateway({
    config,
    facilitator: new HTTPFacilitatorClient({ url: config.facilitatorUrl }),
    idempotency: config.idempotencyFile
      ? new FileIdempotencyStore(config.idempotencyFile)
      : new MemoryIdempotencyStore(),
    receipts: receiptSink(logger, config.receiptsFile),
    logger,
    ...(sales ? { sales } : {}),
    ...(reportSummarizer ? { reportSummarizer } : {}),
  });

  const stopHcsLedger =
    hcsLedger && agentKey
      ? new LedgerPublisher({
          apiUrl: hcsLedger.apiUrl,
          agentAccountId: hcsLedger.agentAccountId,
          sink: hederaTopicSink(hcsLedger.agentAccountId, agentKey, hcsLedger.topicId),
          logger,
          dailyLimit: hcsLedger.dailyLimit,
          cursor: topicCursor(config.mirrorNodeUrl, hcsLedger.topicId),
        }).start(hcsLedger.intervalMs)
      : undefined;

  const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
    logger.log("info", "x402 gateway listening", {
      port,
      network: config.network,
      facilitator: config.facilitatorUrl,
      payTo: config.payTo,
      price: config.price,
      sales: config.sales
        ? { tokenId: config.sales.tokenId, seller: config.sales.agentAccountId }
        : "disabled",
      inference: inference
        ? {
            provider: inference.payTo,
            model: inference.model,
            maxTinybar: `${inference.maxTinybarPerCall}`,
          }
        : "disabled",
      hcsLedger: hcsLedger ? { topic: hcsLedger.topicId, api: hcsLedger.apiUrl } : "disabled",
    });
  });

  const shutdown = () => {
    logger.log("info", "shutting down");
    stopHcsLedger?.();
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
} catch (error) {
  logger.log("error", "gateway failed to start", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
}
