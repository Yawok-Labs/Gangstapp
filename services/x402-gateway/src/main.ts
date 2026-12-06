import { serve } from "@hono/node-server";
import { HTTPFacilitatorClient } from "@x402/core/server";

import { createGateway } from "./app.js";
import { loadConfig } from "./config.js";
import { FileIdempotencyStore, MemoryIdempotencyStore } from "./idempotency.js";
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

  let sales;
  if (config.sales) {
    const rawKey = process.env.AGENT_PRIVATE_KEY;
    if (!rawKey) throw new Error("NFT sales need AGENT_PRIVATE_KEY (hosting secret)");
    const agentKey = parsePrivateKey(rawKey, process.env.AGENT_KEY_TYPE?.toLowerCase());
    await assertKeyControlsAccount(config.mirrorNodeUrl, config.sales.agentAccountId, agentKey);
    sales = createSalesServices(config.sales, config.mirrorNodeUrl, agentKey, logger);
    sales.delivery.resume();
  }

  const app = await createGateway({
    config,
    facilitator: new HTTPFacilitatorClient({ url: config.facilitatorUrl }),
    idempotency: config.idempotencyFile
      ? new FileIdempotencyStore(config.idempotencyFile)
      : new MemoryIdempotencyStore(),
    receipts: receiptSink(logger, config.receiptsFile),
    logger,
    ...(sales ? { sales } : {}),
  });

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
    });
  });

  const shutdown = () => {
    logger.log("info", "shutting down");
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
