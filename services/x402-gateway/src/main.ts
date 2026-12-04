import { serve } from "@hono/node-server";
import { HTTPFacilitatorClient } from "@x402/core/server";

import { createGateway } from "./app.js";
import { loadConfig } from "./config.js";
import { MemoryIdempotencyStore } from "./idempotency.js";
import { jsonLogger } from "./logger.js";
import { receiptSink } from "./receipts.js";

const logger = jsonLogger();

try {
  const config = loadConfig(process.env);
  const app = await createGateway({
    config,
    facilitator: new HTTPFacilitatorClient({ url: config.facilitatorUrl }),
    idempotency: new MemoryIdempotencyStore(),
    receipts: receiptSink(logger, config.receiptsFile),
    logger,
  });

  const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
    logger.log("info", "x402 gateway listening", {
      port,
      network: config.network,
      facilitator: config.facilitatorUrl,
      payTo: config.payTo,
      price: config.price,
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
