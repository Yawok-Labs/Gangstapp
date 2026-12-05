import type { PrivateKey } from "@hiero-ledger/sdk";

import type { SalesSettings } from "../config.js";
import { HBAR_ASSET } from "../hedera.js";
import type { Logger } from "../logger.js";
import { checkTransfer, fetchMirrorTransaction } from "../mirror.js";

import { DeliveryWorker, type PaymentConfirmer } from "./delivery.js";
import { Inventory, mirrorCollectionReader } from "./inventory.js";
import { MemoryOrderStore } from "./orders.js";
import { hederaAgentTreasury } from "./treasury.js";

/** Payment check against the Mirror Node: the agent received the exact price from the buyer. */
export function mirrorPaymentConfirmer(mirrorNodeUrl: string, payTo: string): PaymentConfirmer {
  return async (order) => {
    if (!order.paymentTransactionId) return ["order has no payment transaction"];
    const transaction = await fetchMirrorTransaction(order.paymentTransactionId, {
      baseUrl: mirrorNodeUrl,
    });
    return checkTransfer(transaction, {
      payTo,
      asset: HBAR_ASSET,
      amount: order.priceTinybar,
      payer: order.buyer,
    }).problems;
  };
}

/** Fails fast when the configured key does not control the agent account. */
export async function assertKeyControlsAccount(
  mirrorNodeUrl: string,
  accountId: string,
  key: PrivateKey,
): Promise<void> {
  const response = await fetch(`${mirrorNodeUrl.replace(/\/$/, "")}/api/v1/accounts/${accountId}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`agent account ${accountId} not found on the mirror node`);
  const account = (await response.json()) as { key?: { key?: string } };
  if (account.key?.key?.toLowerCase() !== key.publicKey.toStringRaw().toLowerCase()) {
    throw new Error(`AGENT_PRIVATE_KEY does not control ${accountId}`);
  }
}

/** Builds the production sales services. The key stays inside the treasury. */
export function createSalesServices(
  settings: SalesSettings,
  mirrorNodeUrl: string,
  agentKey: PrivateKey,
  logger: Logger,
) {
  const inventory = new Inventory({
    tokenId: settings.tokenId,
    treasury: settings.agentAccountId,
    reader: mirrorCollectionReader(mirrorNodeUrl),
    webOrigin: settings.webOrigin,
  });
  const orders = new MemoryOrderStore(settings.ordersFile);
  const delivery = new DeliveryWorker({
    orders,
    inventory,
    treasury: hederaAgentTreasury(settings.agentAccountId, agentKey),
    confirmPayment: mirrorPaymentConfirmer(mirrorNodeUrl, settings.agentAccountId),
    logger,
  });
  return { inventory, orders, delivery };
}
