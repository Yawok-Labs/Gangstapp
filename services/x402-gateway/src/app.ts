import { randomUUID } from "node:crypto";

import type { FacilitatorClient, RoutesConfig } from "@x402/core/server";
import { x402ResourceServer } from "@x402/core/server";
import { ExactHederaScheme } from "@x402/hedera/exact/server";
import { paymentMiddleware } from "@x402/hono";
import { type Context, Hono, type Next } from "hono";
import { cors } from "hono/cors";

import type { GatewayConfig } from "./config.js";
import { type FamilyDeps, mountFamilyRoutes, refuseWhilePaused } from "./family/routes.js";
import {
  IDEMPOTENCY_HEADER,
  type IdempotencyStore,
  isValidIdempotencyKey,
  registerIdempotency,
  requestHeader,
  RETRY_SAFE_EXTENSIONS,
} from "./idempotency.js";
import type { Logger } from "./logger.js";
import { buildReceipt, type ReceiptSink } from "./receipts.js";
import type { ReportSummarizer } from "./inference/summary.js";
import { type AccountDataSource, mirrorAccountDataSource } from "./reports/accountHealth.js";
import {
  mountReportHandler,
  mountReportRoutes,
  REPORT_PATH,
  type ReportDeps,
  reportPaymentRoutes,
} from "./reports/routes.js";
import type { DeliveryWorker } from "./sales/delivery.js";
import type { Inventory } from "./sales/inventory.js";
import type { OrderStore } from "./sales/orders.js";
import {
  mountPurchaseHandler,
  mountSalesRoutes,
  PURCHASE_ROUTE,
  registerSalesHooks,
  type SalesDeps,
  salesPaymentRoutes,
} from "./sales/routes.js";

export const PAID_REPORT_PATH = "/api/v1/poc/report";

export interface GatewayDeps {
  config: GatewayConfig;
  facilitator: FacilitatorClient;
  idempotency: IdempotencyStore;
  receipts: ReceiptSink;
  logger: Logger;
  /** Agent Card sales; required when `config.sales` is set. */
  sales?: { inventory: Inventory; orders: OrderStore; delivery: DeliveryWorker };
  /** Data for the account health report; defaults to the Mirror Node. */
  reportSource?: AccountDataSource;
  /** AI summary of paid reports, bought by the agent (when inference is configured). */
  reportSummarizer?: ReportSummarizer;
  /** The family's state, Fiore's commissions and Augusto's treasury (ADR 0011). */
  family?: Omit<FamilyDeps, "settings">;
}

/**
 * HTTP gateway exposing one x402-protected resource on Hedera testnet.
 * Narrow by design (CLAUDE.md §7): it verifies and settles payments and emits
 * receipts; business decisions and the ledger belong to the Go API.
 *
 * Fails at startup if the facilitator does not support exact payments on the
 * configured network, instead of on the first paid request.
 */
export async function createGateway(deps: GatewayDeps): Promise<Hono> {
  const { config, facilitator, idempotency, receipts, logger } = deps;

  const server = new x402ResourceServer(facilitator).register(
    config.network,
    new ExactHederaScheme(),
  );
  const replays = registerIdempotency(server, idempotency, logger);

  let sales: SalesDeps | undefined;
  if (config.sales) {
    if (!deps.sales)
      throw new Error("NFT sales are configured but their services were not provided");
    sales = {
      ...deps.sales,
      config: config.sales,
      network: config.network,
      maxTimeoutSeconds: config.maxTimeoutSeconds,
      idempotency,
      logger,
    };
    registerSalesHooks(server, sales);
  }
  await server.initialize();
  if (!server.hasRegisteredScheme(config.network, "exact")) {
    throw new Error(
      `facilitator ${config.facilitatorUrl} does not support exact payments on ${config.network}`,
    );
  }

  server.onAfterSettle(async (context) => {
    const { result, requirements, paymentPayload } = context;
    if (!result.success) return;
    if (replays.delete(result.transaction)) return;
    const key = requestHeader(context, IDEMPOTENCY_HEADER);
    await receipts.record(
      buildReceipt({
        network: result.network,
        transactionId: result.transaction,
        payer: result.payer ?? "unknown",
        payTo: requirements.payTo,
        asset: requirements.asset,
        amount: result.amount ?? requirements.amount,
        resource: paymentPayload.resource?.url ?? PAID_REPORT_PATH,
        ...(key ? { idempotencyKey: key } : {}),
      }),
    );
  });

  const report: ReportDeps | undefined = config.report
    ? {
        config: config.report,
        network: config.network,
        mirrorNodeUrl: config.mirrorNodeUrl,
        maxTimeoutSeconds: config.maxTimeoutSeconds,
        source: deps.reportSource ?? mirrorAccountDataSource(config.mirrorNodeUrl),
        ...(deps.reportSummarizer ? { summarizer: deps.reportSummarizer } : {}),
        logger,
      }
    : undefined;

  const routes: RoutesConfig = {
    [`GET ${PAID_REPORT_PATH}`]: {
      accepts: [
        {
          scheme: "exact",
          network: config.network,
          payTo: config.payTo,
          price: { amount: config.price.amount, asset: config.price.asset },
          maxTimeoutSeconds: config.maxTimeoutSeconds,
        },
      ],
      description: "Gangstapp PoC sample report (testnet, illustrative content)",
      mimeType: "application/json",
      extensions: RETRY_SAFE_EXTENSIONS,
    },
    ...(sales ? salesPaymentRoutes(sales) : {}),
    ...(report ? reportPaymentRoutes(report) : {}),
  };

  const app = new Hono();

  // Public API for other teams' agents and the web app; no cookies involved.
  app.use(
    "*",
    cors({
      origin: "*",
      allowMethods: ["GET", "POST", "OPTIONS"],
      allowHeaders: [
        "Content-Type",
        "Idempotency-Key",
        "PAYMENT-SIGNATURE",
        "X-PAYMENT",
        "Authorization",
      ],
      exposeHeaders: ["PAYMENT-REQUIRED", "PAYMENT-RESPONSE", "Location"],
    }),
  );

  app.get("/healthz", (c) => c.json({ status: "ok", network: config.network }));

  // Reject malformed keys before any payment is verified.
  const checkIdempotencyKey = async (c: Context, next: Next) => {
    const key = c.req.header(IDEMPOTENCY_HEADER);
    if (key !== undefined && !isValidIdempotencyKey(key.trim())) {
      return c.json(
        {
          error: {
            code: "invalid_idempotency_key",
            message: "Idempotency-Key must be 8-128 chars of [A-Za-z0-9._:-]",
          },
        },
        400,
      );
    }
    await next();
  };
  app.use(PAID_REPORT_PATH, checkIdempotencyKey);

  // The owner can pause Ottavio: its paid routes refuse before any payment.
  if (deps.family) {
    mountFamilyRoutes(app, { ...deps.family, settings: config.family });
    const paused = refuseWhilePaused(deps.family.state, "ottavio");
    if (report) app.use(REPORT_PATH, paused);
    if (sales) app.use(PURCHASE_ROUTE, paused);
  }

  if (report) {
    app.use(REPORT_PATH, checkIdempotencyKey);
    mountReportRoutes(app, report);
  }

  if (sales) {
    app.use(PURCHASE_ROUTE, checkIdempotencyKey);
    mountSalesRoutes(app, sales);
  }

  // Already initialized above, so the middleware does not sync again.
  app.use(paymentMiddleware(routes, server, undefined, undefined, false));

  app.get(PAID_REPORT_PATH, (c) =>
    c.json({
      reportId: randomUUID(),
      generatedAt: new Date().toISOString(),
      network: config.network,
      kind: "poc-sample",
      note: "Illustrative PoC payload. Real agent services will be served by the Go API behind this gateway.",
    }),
  );

  if (sales) mountPurchaseHandler(app, sales);
  if (report) mountReportHandler(app, report);

  app.notFound((c) => c.json({ error: { code: "not_found", message: "resource not found" } }, 404));

  return app;
}
