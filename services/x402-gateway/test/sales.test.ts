import { randomUUID } from "node:crypto";

import { x402Client } from "@x402/core/client";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createClientHederaSigner, PrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { beforeEach, describe, expect, it } from "vitest";

import { createGateway } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { MemoryIdempotencyStore } from "../src/idempotency.js";
import { silentLogger } from "../src/logger.js";
import { type AgentTreasury, DeliveryWorker } from "../src/sales/delivery.js";
import { type CollectionReader, Inventory, type NftHolding } from "../src/sales/inventory.js";
import { MemoryOrderStore } from "../src/sales/orders.js";

import { FakeFacilitator } from "./fakeFacilitator.js";

const TOKEN = "0.0.7000";
const AGENT = "0.0.7001";
const PRICE = "100000000";
const BUYER = "0.0.1111";

type Gateway = Awaited<ReturnType<typeof createGateway>>;

interface PublicOrderBody {
  id: string;
  status: string;
  serial: number;
  buyer: string;
  delivery?: { transactionId: string; hashscanUrl: string };
  refund?: { transactionId: string };
}

class FakeChain implements CollectionReader {
  holdings_ = new Map<number, NftHolding>();
  receivable = new Set<string>([BUYER, "0.0.2222"]);
  readerDown = false;

  constructor() {
    for (let serial = 1; serial <= 23; serial++) {
      this.holdings_.set(serial, { serial, owner: AGENT, deleted: false });
    }
  }

  async holdings(): Promise<NftHolding[]> {
    if (this.readerDown) throw new Error("mirror down");
    return [...this.holdings_.values()].map((h) => ({ ...h }));
  }

  async canReceive(accountId: string) {
    return this.receivable.has(accountId)
      ? { ok: true }
      : { ok: false, reason: `account ${accountId} is not associated` };
  }
}

class FakeTreasury implements AgentTreasury {
  transfers: { serial: number; to: string }[] = [];
  refunds: { to: string; tinybar: bigint }[] = [];
  failTransfers = false;

  constructor(private readonly chain: FakeChain) {}

  async transferNft(_token: string, serial: number, to: string): Promise<string> {
    if (this.failTransfers) throw new Error("TOKEN_NOT_ASSOCIATED_TO_ACCOUNT");
    this.transfers.push({ serial, to });
    this.chain.holdings_.set(serial, { serial, owner: to, deleted: false });
    return `${AGENT}@1700000100.000000001`;
  }

  async refund(to: string, tinybar: bigint): Promise<string> {
    this.refunds.push({ to, tinybar });
    return `${AGENT}@1700000200.000000001`;
  }
}

function payingFetch(app: Gateway, accountId: string) {
  const signer = createClientHederaSigner(accountId, PrivateKey.generateECDSA(), {
    network: "hedera:testnet",
  });
  const client = new x402Client()
    .register("hedera:testnet", new ExactHederaScheme(signer))
    .setSpendControls({
      allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: PRICE }],
    });
  const viaApp = ((input: Request | string | URL, init?: RequestInit) =>
    app.request(input instanceof Request ? input : input.toString(), init)) as typeof fetch;
  return wrapFetchWithPayment(viaApp, client);
}

describe("Agent Card sales", () => {
  let facilitator: FakeFacilitator;
  let chain: FakeChain;
  let treasury: FakeTreasury;
  let delivery: DeliveryWorker;
  let paymentProblems: string[];
  let app: Gateway;

  const buy = async (serial: number, buyer = BUYER, headers: Record<string, string> = {}) => {
    const res = await payingFetch(app, buyer)(
      `http://gateway/api/v1/nft/cards/${serial}/purchase`,
      {
        method: "POST",
        headers,
      },
    );
    return res;
  };

  /** Waits for the background delivery of an order and returns its public view. */
  const settled = async (orderId: string): Promise<PublicOrderBody> => {
    await delivery.deliver(orderId);
    const res = await app.request(`/api/v1/nft/orders/${orderId}`);
    return (await res.json()) as PublicOrderBody;
  };

  beforeEach(async () => {
    facilitator = new FakeFacilitator();
    chain = new FakeChain();
    treasury = new FakeTreasury(chain);
    paymentProblems = [];
    const inventory = new Inventory({
      tokenId: TOKEN,
      treasury: AGENT,
      reader: chain,
      webOrigin: "https://gangstapp.example",
      cacheMs: 0,
    });
    const orders = new MemoryOrderStore();
    delivery = new DeliveryWorker({
      orders,
      inventory,
      treasury,
      confirmPayment: async () => paymentProblems,
      logger: silentLogger,
      retryDelaysMs: [0, 0],
    });
    app = await createGateway({
      config: loadConfig({
        X402_PAY_TO_ACCOUNT_ID: "0.0.5005",
        NFT_TOKEN_ID: TOKEN,
        AGENT_ACCOUNT_ID: AGENT,
        PUBLIC_WEB_ORIGIN: "https://gangstapp.example",
      }),
      facilitator,
      idempotency: new MemoryIdempotencyStore(),
      receipts: { record: async () => undefined },
      logger: silentLogger,
      sales: { inventory, orders, delivery },
    });
  });

  it("lists the collection with live availability and the price for free", async () => {
    chain.holdings_.set(3, { serial: 3, owner: "0.0.4444", deleted: false });
    const res = await app.request("/api/v1/nft/collection");
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const body = (await res.json()) as {
      collection: { tokenId: string; seller: string };
      price: { tinybar: string; hbar: string };
      supply: { total: number; available: number; sold: number };
      cards: { serial: number; status: string; owner?: string; image: string }[];
    };
    expect(body.collection).toMatchObject({ tokenId: TOKEN, seller: AGENT });
    expect(body.price).toMatchObject({ tinybar: PRICE, hbar: "1" });
    expect(body.supply).toMatchObject({ total: 23, available: 22, sold: 1 });
    expect(body.cards[2]).toMatchObject({ serial: 3, status: "sold", owner: "0.0.4444" });
    expect(body.cards[0]?.image).toBe("https://gangstapp.example/art/agents/the-don.webp");
  });

  it("answers 402 with the agent as payee and 1 HBAR as price", async () => {
    const res = await app.request("/api/v1/nft/cards/1/purchase", { method: "POST" });
    expect(res.status).toBe(402);
    const required = decodePaymentRequiredHeader(res.headers.get("PAYMENT-REQUIRED") ?? "");
    expect(required.accepts[0]).toMatchObject({
      network: "hedera:testnet",
      payTo: AGENT,
      asset: "0.0.0",
      amount: PRICE,
    });
  });

  it("refuses unknown and sold cards before asking for payment", async () => {
    chain.holdings_.set(2, { serial: 2, owner: "0.0.4444", deleted: false });
    expect((await app.request("/api/v1/nft/cards/99/purchase", { method: "POST" })).status).toBe(
      404,
    );
    const sold = await app.request("/api/v1/nft/cards/2/purchase", { method: "POST" });
    expect(sold.status).toBe(409);
    expect(await sold.json()).toMatchObject({ error: { code: "card_sold" } });
  });

  it("charges once, then delivers the card to the buyer", async () => {
    const res = await buy(5);
    expect(res.status).toBe(202);
    const { order } = (await res.json()) as { order: PublicOrderBody };
    expect(order).toMatchObject({ serial: 5, buyer: BUYER, status: "awaiting_payment" });
    expect(facilitator.settlements).toHaveLength(1);

    const final = await settled(order.id);
    expect(final.status).toBe("delivered");
    expect(final.delivery?.hashscanUrl).toContain("hashscan.io/testnet/transaction/");
    expect(treasury.transfers).toEqual([{ serial: 5, to: BUYER }]);

    const card = (await (await app.request("/api/v1/nft/cards/5")).json()) as { status: string };
    expect(card.status).toBe("sold");
  });

  it("does not charge a buyer whose account cannot receive the token", async () => {
    const res = await buy(5, "0.0.3333");
    expect(res.status).toBe(402);
    expect(facilitator.settlements).toHaveLength(0);
    const card = (await (await app.request("/api/v1/nft/cards/5")).json()) as { status: string };
    expect(card.status).toBe("available");
  });

  it("reports eligibility for free", async () => {
    const ok = await app.request(`/api/v1/nft/cards/5/eligibility?buyer=${BUYER}`);
    expect(await ok.json()).toMatchObject({ eligible: true });
    const no = await app.request("/api/v1/nft/cards/5/eligibility?buyer=0.0.3333");
    expect(await no.json()).toMatchObject({
      eligible: false,
      refusal: { code: "buyer_cannot_receive" },
    });
    expect((await app.request("/api/v1/nft/cards/5/eligibility")).status).toBe(400);
  });

  it("does not sell a card that is reserved or sold to a second buyer", async () => {
    const first = (await (await buy(7)).json()) as { order: PublicOrderBody };
    await settled(first.order.id);
    const second = await buy(7, "0.0.2222");
    expect(second.status).toBe(409);
    expect(facilitator.settlements).toHaveLength(1);
  });

  it("refunds the price when the card cannot be delivered", async () => {
    treasury.failTransfers = true;
    const { order } = (await (await buy(9)).json()) as { order: PublicOrderBody };
    const final = await settled(order.id);
    expect(final.status).toBe("refunded");
    expect(final.refund?.transactionId).toBeTruthy();
    expect(treasury.refunds).toEqual([{ to: BUYER, tinybar: BigInt(PRICE) }]);
  });

  it("keeps the card when the payment is not confirmed on-chain", async () => {
    paymentProblems = ["payTo received 0"];
    const { order } = (await (await buy(10)).json()) as { order: PublicOrderBody };
    const final = await settled(order.id);
    expect(final.status).toBe("payment_unconfirmed");
    expect(treasury.transfers).toHaveLength(0);
    expect(treasury.refunds).toHaveLength(0);
  });

  it("cancels the order and frees the card when settlement fails", async () => {
    facilitator.failSettle = true;
    const res = await buy(11);
    expect(res.status).toBeGreaterThanOrEqual(400);
    facilitator.failSettle = false;
    const card = (await (await app.request("/api/v1/nft/cards/11")).json()) as { status: string };
    expect(card.status).toBe("available");
  });

  it("returns the same order when a purchase is retried with the same Idempotency-Key", async () => {
    const key = randomUUID();
    const first = (await (await buy(12, BUYER, { "Idempotency-Key": key })).json()) as {
      order: PublicOrderBody;
    };
    await settled(first.order.id);
    const retryRes = await buy(12, BUYER, { "Idempotency-Key": key });
    const retry = (await retryRes.json()) as {
      order: PublicOrderBody;
    };
    expect(retry.order.id).toBe(first.order.id);
    expect(facilitator.settlements).toHaveLength(1);
    expect(treasury.transfers).toHaveLength(1);
  });

  it("answers 503 when the Mirror Node is unavailable", async () => {
    chain.readerDown = true;
    expect((await app.request("/api/v1/nft/collection")).status).toBe(503);
    expect((await app.request("/api/v1/nft/cards/1/purchase", { method: "POST" })).status).toBe(
      503,
    );
  });
});
