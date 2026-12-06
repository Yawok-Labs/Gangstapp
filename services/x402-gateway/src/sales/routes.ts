import { createHash } from "node:crypto";

import { COLLECTION } from "@gangstapp/collection";
import type { RoutesConfig } from "@x402/core/server";
import type { x402ResourceServer } from "@x402/core/server";
import type { Hono } from "hono";

import { HBAR_ASSET } from "../hedera.js";
import {
  type IdempotencyStore,
  idempotencyId,
  requestHeader,
  requestRoute,
  RETRY_SAFE_EXTENSIONS,
} from "../idempotency.js";
import type { Logger } from "../logger.js";

import type { DeliveryWorker } from "./delivery.js";
import type { Inventory } from "./inventory.js";
import { type OrderStore, publicOrder } from "./orders.js";

/**
 * Agent Card sales over x402 (ADR 0005). Flow for one purchase:
 *
 * 1. Unpaid POST → guard rejects unknown/sold/reserved cards, else 402 with
 *    the price (payTo = the agent's own account).
 * 2. Paid POST → facilitator verifies → `afterVerify` reserves the card after
 *    re-reading ownership on-chain and checking the buyer can receive it. A
 *    refusal aborts BEFORE settlement, so the buyer is not charged.
 * 3. Handler creates the order (`awaiting_payment`) and answers 202.
 * 4. Settlement succeeds → order `paid` → delivery worker confirms the payment
 *    on the Mirror Node and transfers the NFT (refund if delivery fails).
 *    Settlement fails → order `cancelled`, reservation released.
 */

export const NFT_API = "/api/v1/nft";
export const PURCHASE_ROUTE = `${NFT_API}/cards/:serial/purchase`;
const PURCHASE_PATH = /^\/api\/v1\/nft\/cards\/(\d{1,4})\/purchase$/;

export interface SalesConfig {
  tokenId: string;
  agentAccountId: string;
  /** Price per card in tinybar (1 HBAR = 10^8). */
  priceTinybar: string;
  /** Origin of the public web app, for links in responses. */
  webOrigin: string;
}

export interface SalesDeps {
  config: SalesConfig;
  network: `${string}:${string}`;
  maxTimeoutSeconds: number;
  inventory: Inventory;
  orders: OrderStore;
  delivery: DeliveryWorker;
  idempotency: IdempotencyStore;
  logger: Logger;
}

/** How long a paid card stays blocked while it is delivered or refunded. */
const PAID_HOLD_MS = 30 * 60_000;

const hbar = (tinybar: string) => {
  const value = BigInt(tinybar);
  const whole = value / 100_000_000n;
  const fraction = (value % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
};

function serialFromPath(path: string): number | undefined {
  const match = PURCHASE_PATH.exec(path);
  return match ? Number(match[1]) : undefined;
}

/** Links a verified payment to its order: hash of the signed payment header. */
function paymentKey(header: string | undefined): string | undefined {
  return header ? createHash("sha256").update(header).digest("hex") : undefined;
}

function paymentKeyOfContext(context: { transportContext?: unknown }): string | undefined {
  return paymentKey(
    requestHeader(context, "payment-signature") ?? requestHeader(context, "x-payment"),
  );
}

function purchaseSerial(context: { transportContext?: unknown }): number | undefined {
  const route = requestRoute(context);
  return route?.method === "POST" ? serialFromPath(route.path) : undefined;
}

const errorBody = (code: string, message: string) => ({ error: { code, message } });

export function salesPaymentRoutes(deps: SalesDeps): RoutesConfig {
  const { config, network, maxTimeoutSeconds } = deps;
  return {
    [`POST ${PURCHASE_ROUTE}`]: {
      accepts: [
        {
          scheme: "exact",
          network,
          payTo: config.agentAccountId,
          price: { amount: config.priceTinybar, asset: HBAR_ASSET },
          maxTimeoutSeconds,
        },
      ],
      description: `${COLLECTION.name}: buy one 1-of-1 card (Hedera testnet NFT ${config.tokenId})`,
      mimeType: "application/json",
      extensions: RETRY_SAFE_EXTENSIONS,
    },
  };
}

export function registerSalesHooks(server: x402ResourceServer, deps: SalesDeps): void {
  const { inventory, orders, delivery, idempotency, logger } = deps;

  server.onAfterVerify(async (context) => {
    const serial = purchaseSerial(context);
    if (serial === undefined) return;

    // Idempotent replay: the stored response is returned, nothing is reserved.
    const id = idempotencyId(context);
    if (id && (await idempotency.get(id))?.state === "completed") return;

    const payer = context.result.payer;
    const key = paymentKeyOfContext(context);
    if (!payer || !key) {
      return { abort: true, reason: "payer_unknown", message: "could not identify the payer" };
    }
    try {
      const refusal = await inventory.reserve(serial, payer, key);
      if (refusal) return { abort: true, reason: refusal.code, message: refusal.message };
    } catch (error) {
      logger.log("error", "could not reserve card", {
        serial,
        error: error instanceof Error ? error.message : String(error),
      });
      return {
        abort: true,
        reason: "inventory_unavailable",
        message: "could not read the collection on-chain; you were not charged, retry later",
      };
    }
    return undefined;
  });

  server.onAfterSettle(async (context) => {
    if (purchaseSerial(context) === undefined || !context.result.success) return;
    const key = paymentKeyOfContext(context);
    const order = key ? orders.byPaymentKey(key) : undefined;
    if (!key || !order || order.status !== "awaiting_payment") return;

    const paid = orders.update(order.id, {
      status: "paid",
      paymentTransactionId: context.result.transaction,
    });
    inventory.extend(key, PAID_HOLD_MS);
    logger.log("info", "card paid", { orderId: paid.id, serial: paid.serial, buyer: paid.buyer });
    void delivery.deliver(paid.id).catch((error: unknown) => {
      logger.log("error", "delivery crashed", {
        orderId: paid.id,
        error: error instanceof Error ? error.message : String(error),
      });
    });
  });

  const cancel = async (context: { transportContext?: unknown }) => {
    if (purchaseSerial(context) === undefined) return;
    const key = paymentKeyOfContext(context);
    if (!key) return;
    const order = orders.byPaymentKey(key);
    if (order?.status === "awaiting_payment") orders.update(order.id, { status: "cancelled" });
    inventory.release(key);
  };
  server.onSettleFailure(cancel);
  server.onVerifiedPaymentCanceled(cancel);
}

export function mountSalesRoutes(app: Hono, deps: SalesDeps): void {
  const { config, network, inventory, orders } = deps;

  const UNAVAILABLE = errorBody("inventory_unavailable", "could not read the collection on-chain");
  const parseSerial = (raw: string | undefined): number | undefined =>
    raw && /^\d{1,4}$/.test(raw) ? Number(raw) : undefined;

  app.get(`${NFT_API}/collection`, async (c) => {
    let cards;
    try {
      cards = await inventory.cards();
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
    const count = (status: string) => cards.filter((card) => card.status === status).length;
    return c.json({
      collection: {
        name: COLLECTION.name,
        symbol: COLLECTION.symbol,
        description: COLLECTION.description,
        network,
        tokenId: config.tokenId,
        hashscanUrl: `https://hashscan.io/testnet/token/${config.tokenId}`,
        seller: config.agentAccountId,
        utility: "none: collectible only",
      },
      price: { asset: "HBAR", tinybar: config.priceTinybar, hbar: hbar(config.priceTinybar) },
      supply: {
        total: cards.length,
        available: count("available"),
        reserved: count("reserved"),
        sold: count("sold"),
      },
      purchase: {
        method: "POST",
        path: PURCHASE_ROUTE,
        payment: "x402 v2, scheme exact, Hedera testnet, HBAR",
        buyerRequirement: `your account must already be associated with ${config.tokenId} (automatic association is not accepted)`,
        eligibility: `${NFT_API}/cards/:serial/eligibility?buyer=0.0.x`,
        docs: new URL("/developers", config.webOrigin).toString(),
      },
      cards,
    });
  });

  app.get(`${NFT_API}/cards/:serial`, async (c) => {
    const serial = parseSerial(c.req.param("serial"));
    try {
      const card = serial === undefined ? undefined : await inventory.card(serial);
      if (!card) return c.json(errorBody("unknown_card", "card not found"), 404);
      return c.json(card);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  /** Free pre-check so a buyer learns about problems before paying. */
  app.get(`${NFT_API}/cards/:serial/eligibility`, async (c) => {
    const serial = parseSerial(c.req.param("serial"));
    const buyer = c.req.query("buyer")?.trim() ?? "";
    if (!/^0\.0\.\d+$/.test(buyer)) {
      return c.json(errorBody("invalid_buyer", "pass ?buyer=0.0.x (your Hedera account id)"), 400);
    }
    try {
      const card = serial === undefined ? undefined : await inventory.card(serial, true);
      if (!card) return c.json(errorBody("unknown_card", "card not found"), 404);
      const refusal =
        inventory.refusal(card, buyer) ??
        (await (async () => {
          const check = await inventory.canReceive(buyer);
          return check.ok
            ? undefined
            : { code: "buyer_cannot_receive", message: check.reason ?? "cannot receive" };
        })());
      return c.json({
        serial: card.serial,
        buyer,
        eligible: !refusal,
        ...(refusal ? { refusal } : {}),
      });
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
  });

  // Before the payment middleware: never ask for money for a card that cannot be sold.
  app.use(PURCHASE_ROUTE, async (c, next) => {
    // A paid request may be a replay of a completed purchase (Idempotency-Key or
    // the payment-identifier inside the payment): let the payment flow answer it.
    // A non-replay is still refused by the reservation check, before settlement.
    const paid = c.req.header("payment-signature") ?? c.req.header("x-payment");
    if (c.req.method !== "POST" || c.req.header("idempotency-key") || paid) return next();
    const serial = parseSerial(c.req.param("serial"));
    try {
      const card = serial === undefined ? undefined : await inventory.card(serial);
      if (!card) return c.json(errorBody("unknown_card", "card not found"), 404);
      const refusal = inventory.refusal(card);
      if (refusal) return c.json(errorBody(refusal.code, refusal.message), 409);
    } catch {
      return c.json(UNAVAILABLE, 503);
    }
    return next();
  });

  app.get(`${NFT_API}/orders/:id`, (c) => {
    const order = orders.get(c.req.param("id"));
    if (!order) return c.json(errorBody("order_not_found", "order not found"), 404);
    return c.json(publicOrder(order));
  });
}

/** The paid handler; registered after the payment middleware. */
export function mountPurchaseHandler(app: Hono, deps: SalesDeps): void {
  const { config, inventory, orders } = deps;
  app.post(PURCHASE_ROUTE, (c) => {
    const key = paymentKey(c.req.header("payment-signature") ?? c.req.header("x-payment"));
    const reservation = key ? inventory.reservationFor(key) : undefined;
    const character = reservation ? inventory.character(reservation.serial) : undefined;
    if (!key || !reservation || !character) {
      // >= 400: the middleware cancels settlement, so nothing is charged.
      return c.json(errorBody("reservation_missing", "the card is no longer reserved"), 409);
    }
    const order =
      orders.byPaymentKey(key) ??
      orders.create({
        tokenId: config.tokenId,
        serial: reservation.serial,
        characterId: character.id,
        buyer: reservation.payer,
        priceTinybar: config.priceTinybar,
        paymentKey: key,
      });
    const statusUrl = `${NFT_API}/orders/${order.id}`;
    c.header("Location", statusUrl);
    return c.json(
      {
        order: publicOrder(order),
        statusUrl,
        next: "The NFT is transferred after settlement, usually within seconds. Poll statusUrl until status is delivered.",
      },
      202,
    );
  });
}
