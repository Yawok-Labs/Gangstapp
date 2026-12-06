import { serve } from "@hono/node-server";
import { HTTPFacilitatorClient } from "@x402/core/server";

import { createGateway } from "./app.js";
import { loadConfig } from "./config.js";
import { FileIdempotencyStore, MemoryIdempotencyStore } from "./idempotency.js";
import { LedgerPublisher, topicCursor } from "./hcs/ledgerPublisher.js";
import { hederaTopicSink } from "./hcs/topicSink.js";
import type { PrivateKey } from "@hiero-ledger/sdk";

import { type FamilyAgentId, familyEnvPrefix } from "./family/agents.js";
import { CommissionDesk } from "./family/commission.js";
import { FamilyState } from "./family/state.js";
import { hederaTreasuryRail, Treasurer } from "./family/treasury.js";
import { paidCompletion, rhizoSummarizer } from "./inference/summary.js";
import { jsonLogger } from "./logger.js";
import { parsePrivateKey } from "./keys.js";
import { receiptSink } from "./receipts.js";
import { assertKeyControlsAccount, createSalesServices } from "./sales/setup.js";
import { assertWritableFile } from "./storage.js";

const logger = jsonLogger();

try {
  const config = loadConfig(process.env);
  const { family } = config;
  for (const file of [
    config.receiptsFile,
    config.sales?.ordersFile,
    config.idempotencyFile,
    family.stateFile,
    family.commissionsFile,
  ]) {
    if (file) await assertWritableFile(file);
  }

  // Each family agent signs with its OWN key (hosting secrets), checked against its account.
  const keys: Partial<Record<FamilyAgentId, PrivateKey>> = {};
  for (const [id, account] of Object.entries(family.accounts) as [FamilyAgentId, string][]) {
    const prefix = familyEnvPrefix(id);
    const raw = process.env[`${prefix}_PRIVATE_KEY`];
    if (!raw) throw new Error(`${prefix}_PRIVATE_KEY is required for ${id} (hosting secret)`);
    const key = parsePrivateKey(raw, process.env[`${prefix}_KEY_TYPE`]?.toLowerCase());
    await assertKeyControlsAccount(config.mirrorNodeUrl, account, key);
    keys[id] = key;
  }

  // Ottavio signs card deliveries and its own input purchases.
  const inference = config.report?.inference;
  const hcsLedger = config.hcsLedger;
  const agentKey = keys.ottavio;
  if ((config.sales || inference) && !agentKey) {
    throw new Error("NFT sales and inference need AGENT_PRIVATE_KEY (hosting secret)");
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

  const familyState = await FamilyState.load(family.stateFile);

  // Fiore buys a books review from Rhizo with its own key and budget.
  const fioreKey = keys.fiore;
  const desk =
    family.procurement && fioreKey && inference && family.ledgerApiUrl && family.accounts.fiore
      ? await CommissionDesk.open({
          apiUrl: family.ledgerApiUrl,
          accounts: family.accounts,
          completion: paidCompletion({
            settings: {
              ...inference,
              maxTinybarPerCall: family.procurement.maxTinybarPerJob,
              dailyBudgetTinybar: family.procurement.dailyBudgetTinybar,
            },
            agentAccountId: family.accounts.fiore,
            agentKey: fioreKey,
            logger,
          }),
          logger,
          ...(family.commissionsFile ? { file: family.commissionsFile } : {}),
        })
      : undefined;

  // Augusto tops up the others from the family treasury.
  const augustoKey = keys.augusto;
  const { augusto: augustoAccount, ...beneficiaries } = family.accounts;
  const treasurer =
    family.treasury && augustoKey && augustoAccount
      ? new Treasurer({
          treasuryAccount: augustoAccount,
          beneficiaries,
          policy: family.treasury,
          rail: hederaTreasuryRail(config.mirrorNodeUrl, augustoAccount, augustoKey),
          state: familyState,
          logger,
        })
      : undefined;
  const stopTreasury = treasurer?.start(family.treasury?.intervalMs ?? 300_000);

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
    family: {
      state: familyState,
      ...(desk ? { desk } : {}),
      ...(treasurer ? { treasurer } : {}),
      ...(hcsLedger ? { hcsLedgerTopic: hcsLedger.topicId } : {}),
    },
  });

  // The HCS ledger is signed by its publisher (Lenny once configured).
  const publisherKey = hcsLedger ? keys[hcsLedger.publisher] : undefined;
  const stopHcsLedger =
    hcsLedger && publisherKey
      ? new LedgerPublisher({
          apiUrl: hcsLedger.apiUrl,
          accounts: hcsLedger.accounts,
          sink: hederaTopicSink(hcsLedger.agentAccountId, publisherKey, hcsLedger.topicId),
          logger,
          dailyLimit: hcsLedger.dailyLimit,
          cursor: topicCursor(config.mirrorNodeUrl, hcsLedger.topicId),
          isPaused: () => familyState.isPaused(hcsLedger.publisher),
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
      hcsLedger: hcsLedger
        ? { topic: hcsLedger.topicId, publisher: hcsLedger.publisher, api: hcsLedger.apiUrl }
        : "disabled",
      family: family.accounts,
      operatorActions: family.operatorKeySha256 ? "enabled" : "disabled",
    });
  });

  const shutdown = () => {
    logger.log("info", "shutting down");
    stopHcsLedger?.();
    stopTreasury?.();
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
