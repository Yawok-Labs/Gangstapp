import { randomUUID } from "node:crypto";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

import { hashscanTransactionUrl } from "../hedera.js";

/**
 * Order lifecycle (payment and delivery are separate Hedera transactions, so
 * the sale is NOT atomic; CLAUDE.md §4.1):
 *
 *   awaiting_payment → paid → delivered
 *                           ↘ refunded         (delivery failed, price returned)
 *                           ↘ delivery_failed  (delivery and refund failed: manual action)
 *                           ↘ payment_unconfirmed (Mirror Node disagrees with the facilitator: manual review)
 *   awaiting_payment → cancelled                (payment never settled; nothing charged)
 *
 * An order is complete only when the NFT transfer is confirmed.
 */
export type OrderStatus =
  | "awaiting_payment"
  | "paid"
  | "delivered"
  | "refunded"
  | "delivery_failed"
  | "payment_unconfirmed"
  | "cancelled";

export interface Order {
  id: string;
  kind: "nft.purchase";
  tokenId: string;
  serial: number;
  characterId: string;
  buyer: string;
  priceTinybar: string;
  status: OrderStatus;
  /** Internal link between the verified payment and this order. Never exposed. */
  paymentKey: string;
  paymentTransactionId?: string;
  /** Set once the Mirror Node confirmed recipient, asset and amount of the payment. */
  paymentConfirmed?: boolean;
  deliveryTransactionId?: string;
  refundTransactionId?: string;
  attempts: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export type NewOrder = Pick<
  Order,
  "tokenId" | "serial" | "characterId" | "buyer" | "priceTinybar" | "paymentKey"
>;

/** Public view of an order: no internal keys, plus HashScan links. */
export function publicOrder(order: Order) {
  const link = (id?: string) => (id ? hashscanTransactionUrl(id) : undefined);
  return {
    id: order.id,
    kind: order.kind,
    status: order.status,
    tokenId: order.tokenId,
    serial: order.serial,
    characterId: order.characterId,
    buyer: order.buyer,
    price: { asset: "HBAR", tinybar: order.priceTinybar },
    payment: order.paymentTransactionId
      ? { transactionId: order.paymentTransactionId, hashscanUrl: link(order.paymentTransactionId) }
      : undefined,
    delivery: order.deliveryTransactionId
      ? {
          transactionId: order.deliveryTransactionId,
          hashscanUrl: link(order.deliveryTransactionId),
        }
      : undefined,
    refund: order.refundTransactionId
      ? { transactionId: order.refundTransactionId, hashscanUrl: link(order.refundTransactionId) }
      : undefined,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export interface OrderStore {
  create(input: NewOrder): Order;
  get(id: string): Order | undefined;
  byPaymentKey(paymentKey: string): Order | undefined;
  update(id: string, patch: Partial<Omit<Order, "id" | "kind" | "createdAt">>): Order;
  /** Orders paid but not finished, to resume after a restart. */
  unfinished(): Order[];
}

/**
 * In-memory store. When `file` is set, every change is appended as a JSON line
 * and replayed on start, so a restart does not lose paid orders. Temporary:
 * orders move to Postgres owned by Go (docs/backlog.md).
 */
export class MemoryOrderStore implements OrderStore {
  private readonly orders = new Map<string, Order>();

  constructor(
    private readonly file?: string,
    private readonly now: () => Date = () => new Date(),
  ) {
    if (file && existsSync(file)) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        if (!line.trim()) continue;
        const order = JSON.parse(line) as Order;
        this.orders.set(order.id, order);
      }
    }
  }

  private persist(order: Order): void {
    if (this.file) appendFileSync(this.file, `${JSON.stringify(order)}\n`, "utf8");
  }

  create(input: NewOrder): Order {
    const at = this.now().toISOString();
    const order: Order = {
      ...input,
      id: randomUUID(),
      kind: "nft.purchase",
      status: "awaiting_payment",
      attempts: 0,
      createdAt: at,
      updatedAt: at,
    };
    this.orders.set(order.id, order);
    this.persist(order);
    return order;
  }

  get(id: string): Order | undefined {
    return this.orders.get(id);
  }

  byPaymentKey(paymentKey: string): Order | undefined {
    for (const order of this.orders.values()) if (order.paymentKey === paymentKey) return order;
    return undefined;
  }

  update(id: string, patch: Partial<Omit<Order, "id" | "kind" | "createdAt">>): Order {
    const current = this.orders.get(id);
    if (!current) throw new Error(`order ${id} not found`);
    const next: Order = { ...current, ...patch, updatedAt: this.now().toISOString() };
    this.orders.set(id, next);
    this.persist(next);
    return next;
  }

  unfinished(): Order[] {
    return [...this.orders.values()].filter((order) => order.status === "paid");
  }
}
