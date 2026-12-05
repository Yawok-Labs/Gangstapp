import type { Logger } from "../logger.js";

import type { Inventory } from "./inventory.js";
import type { Order, OrderStore } from "./orders.js";

/**
 * Signs as the agent. The only component that holds the agent's key
 * (CLAUDE.md §8: access to the signing module is restricted).
 */
export interface AgentTreasury {
  /** Transfers serial `serial` of `tokenId` from the agent to `to`. Returns the transaction id. */
  transferNft(tokenId: string, serial: number, to: string): Promise<string>;
  /** Returns `tinybar` HBAR to `to`. Returns the transaction id. */
  refund(to: string, tinybar: bigint): Promise<string>;
}

/**
 * Independent on-chain check of the payment before the card leaves the
 * treasury. Returns the problems found (empty = confirmed); throws when the
 * answer is not known yet (e.g. the Mirror Node has not ingested it).
 */
export type PaymentConfirmer = (order: Order) => Promise<string[]>;

export interface DeliveryEvent {
  kind: "nft.delivery" | "nft.refund" | "nft.delivery_failed";
  orderId: string;
  tokenId: string;
  serial: number;
  buyer: string;
  transactionId?: string;
  error?: string;
}

export interface DeliveryOptions {
  orders: OrderStore;
  inventory: Inventory;
  treasury: AgentTreasury;
  confirmPayment: PaymentConfirmer;
  logger: Logger;
  onEvent?: (event: DeliveryEvent) => Promise<void> | void;
  /** Delays between delivery attempts. Default 2s, 5s, 15s (4 attempts). */
  retryDelaysMs?: readonly number[];
  sleep?: (ms: number) => Promise<void>;
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Delivers paid orders: transfers the NFT, retrying transient failures. If
 * every attempt fails, the agent refunds the price so a buyer never pays for
 * nothing; if the refund fails too, the order is flagged for manual action.
 */
export class DeliveryWorker {
  private readonly running = new Map<string, Promise<Order>>();
  private readonly delays: readonly number[];
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: DeliveryOptions) {
    this.delays = options.retryDelaysMs ?? [2_000, 5_000, 15_000];
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /** Starts delivery once per order; concurrent calls share the same run. */
  deliver(orderId: string): Promise<Order> {
    const existing = this.running.get(orderId);
    if (existing) return existing;
    const run = this.run(orderId).finally(() => this.running.delete(orderId));
    this.running.set(orderId, run);
    return run;
  }

  /** Resumes orders that were paid but not finished (e.g. after a restart). */
  resume(): void {
    for (const order of this.options.orders.unfinished()) void this.deliver(order.id);
  }

  private async emit(event: DeliveryEvent): Promise<void> {
    try {
      await this.options.onEvent?.(event);
    } catch (error) {
      this.options.logger.log("error", "delivery event sink failed", {
        error: errorMessage(error),
      });
    }
  }

  private async run(orderId: string): Promise<Order> {
    const { orders, inventory, treasury, confirmPayment, logger } = this.options;
    let order = orders.get(orderId);
    if (!order) throw new Error(`order ${orderId} not found`);
    if (order.status !== "paid") return order;

    const base = { orderId, tokenId: order.tokenId, serial: order.serial, buyer: order.buyer };

    for (let attempt = 0; attempt <= this.delays.length; attempt++) {
      try {
        if (!order.paymentConfirmed) {
          const problems = await confirmPayment(order);
          if (problems.length > 0) {
            order = orders.update(orderId, {
              status: "payment_unconfirmed",
              lastError: problems.join("; "),
            });
            inventory.release(order.paymentKey);
            logger.log("error", "payment not confirmed on-chain: card kept", { ...base, problems });
            return order;
          }
          order = orders.update(orderId, { paymentConfirmed: true });
        }
        const transactionId = await treasury.transferNft(order.tokenId, order.serial, order.buyer);
        order = orders.update(orderId, {
          status: "delivered",
          deliveryTransactionId: transactionId,
          attempts: order.attempts + 1,
        });
        inventory.release(order.paymentKey);
        inventory.invalidate();
        logger.log("info", "nft delivered", { ...base, transactionId });
        await this.emit({ kind: "nft.delivery", ...base, transactionId });
        return order;
      } catch (error) {
        order = orders.update(orderId, {
          attempts: order.attempts + 1,
          lastError: errorMessage(error),
        });
        logger.log("warn", "nft delivery attempt failed", { ...base, error: errorMessage(error) });
        const delay = this.delays[attempt];
        if (delay !== undefined) await this.sleep(delay);
      }
    }

    if (!order.paymentConfirmed) {
      // Never refund a payment we could not see on-chain.
      order = orders.update(orderId, { status: "delivery_failed" });
      inventory.release(order.paymentKey);
      logger.log("error", "payment could not be confirmed: manual action needed", base);
      await this.emit({ kind: "nft.delivery_failed", ...base, error: order.lastError ?? "" });
      return order;
    }

    try {
      const transactionId = await treasury.refund(order.buyer, BigInt(order.priceTinybar));
      order = orders.update(orderId, { status: "refunded", refundTransactionId: transactionId });
      inventory.release(order.paymentKey);
      logger.log("warn", "nft delivery failed, price refunded", { ...base, transactionId });
      await this.emit({ kind: "nft.refund", ...base, transactionId });
    } catch (error) {
      order = orders.update(orderId, { status: "delivery_failed", lastError: errorMessage(error) });
      logger.log("error", "nft delivery and refund failed: manual action needed", {
        ...base,
        error: errorMessage(error),
      });
      await this.emit({ kind: "nft.delivery_failed", ...base, error: errorMessage(error) });
    }
    return order;
  }
}
