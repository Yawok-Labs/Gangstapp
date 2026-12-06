import { randomUUID } from "node:crypto";

import { x402Client } from "@x402/core/client";
import { decodePaymentRequiredHeader, decodePaymentResponseHeader } from "@x402/core/http";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createClientHederaSigner, PrivateKey } from "@x402/hedera";
import {
  appendPaymentIdentifierToExtensions,
  PAYMENT_IDENTIFIER,
} from "@x402/extensions/payment-identifier";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { beforeEach, describe, expect, it } from "vitest";

import { createGateway, PAID_REPORT_PATH } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { MemoryIdempotencyStore } from "../src/idempotency.js";
import { silentLogger } from "../src/logger.js";
import type { PaymentReceipt } from "../src/receipts.js";

import { FakeFacilitator } from "./fakeFacilitator.js";

const PAY_TO = "0.0.5005";
const PRICE = "1000000";

type Gateway = Awaited<ReturnType<typeof createGateway>>;

/** `paymentId`: send it inside the payment (x402 payment-identifier), as spec clients do. */
function payingFetch(app: Gateway, accountId: string, paymentId?: string) {
  const signer = createClientHederaSigner(accountId, PrivateKey.generateECDSA(), {
    network: "hedera:testnet",
  });
  const client = new x402Client()
    .register("hedera:testnet", new ExactHederaScheme(signer))
    .setSpendControls({
      allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: PRICE }],
    });
  if (paymentId) {
    client.registerExtension({
      key: PAYMENT_IDENTIFIER,
      enrichPaymentPayload: async (payload) => {
        const extensions = { ...payload.extensions };
        appendPaymentIdentifierToExtensions(extensions, paymentId);
        return { ...payload, extensions };
      },
    });
  }
  const viaApp = ((input: Request | string | URL, init?: RequestInit) =>
    app.request(input instanceof Request ? input : input.toString(), init)) as typeof fetch;
  return wrapFetchWithPayment(viaApp, client);
}

describe("x402 gateway", () => {
  let facilitator: FakeFacilitator;
  let receipts: PaymentReceipt[];
  let app: Gateway;

  beforeEach(async () => {
    facilitator = new FakeFacilitator();
    receipts = [];
    app = await createGateway({
      config: loadConfig({ X402_PAY_TO_ACCOUNT_ID: PAY_TO, X402_PRICE_AMOUNT: PRICE }),
      facilitator,
      idempotency: new MemoryIdempotencyStore(),
      receipts: { record: async (r) => void receipts.push(r) },
      logger: silentLogger,
    });
  });

  it("serves health without payment", async () => {
    const res = await app.request("/healthz");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", network: "hedera:testnet" });
  });

  it("answers 402 with Hedera testnet requirements when unpaid", async () => {
    const res = await app.request(PAID_REPORT_PATH);
    expect(res.status).toBe(402);

    const header = res.headers.get("PAYMENT-REQUIRED");
    expect(header).toBeTruthy();
    const required = decodePaymentRequiredHeader(header ?? "");
    expect(required.accepts).toHaveLength(1);
    expect(required.accepts[0]).toMatchObject({
      scheme: "exact",
      network: "hedera:testnet",
      payTo: PAY_TO,
      asset: "0.0.0",
      amount: PRICE,
    });
    expect(facilitator.settlements).toHaveLength(0);
    // Retry safety is visible before paying (x402 payment-identifier extension).
    expect(required.extensions?.[PAYMENT_IDENTIFIER]).toMatchObject({ info: { required: false } });
  });

  it("does not charge twice when a retry carries the same payment-identifier", async () => {
    const paymentId = `pay_${randomUUID().replaceAll("-", "")}`;
    const first = await payingFetch(
      app,
      "0.0.1111",
      paymentId,
    )(`http://gateway${PAID_REPORT_PATH}`);
    expect(first.status).toBe(200);
    const firstBody = await first.json();

    // A new client signs a fresh payment, but with the same identifier.
    const retry = await payingFetch(
      app,
      "0.0.1111",
      paymentId,
    )(`http://gateway${PAID_REPORT_PATH}`);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(firstBody);
    expect(facilitator.settlements).toHaveLength(1);
    expect(receipts).toHaveLength(1);
  });

  it("settles a payment, returns the resource and records a receipt", async () => {
    const pay = payingFetch(app, "0.0.1111");
    const res = await pay(`http://gateway${PAID_REPORT_PATH}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ kind: "poc-sample", network: "hedera:testnet" });

    const settlement = decodePaymentResponseHeader(res.headers.get("PAYMENT-RESPONSE") ?? "");
    expect(settlement).toMatchObject({
      success: true,
      payer: "0.0.1111",
      network: "hedera:testnet",
    });
    expect(facilitator.settlements).toHaveLength(1);

    expect(receipts).toEqual([
      expect.objectContaining({
        kind: "x402.settlement",
        payer: "0.0.1111",
        payTo: PAY_TO,
        asset: "0.0.0",
        amount: PRICE,
        transactionId: settlement.transaction,
        hashscanUrl: expect.stringContaining(
          "hashscan.io/testnet/transaction/0.0.9000-1700000000-",
        ) as string,
      }),
    ]);
  });

  it("does not charge twice when a request is retried with the same Idempotency-Key", async () => {
    const pay = payingFetch(app, "0.0.1111");
    const key = randomUUID();

    const first = await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });
    const firstBody = await first.json();
    const firstSettlement = decodePaymentResponseHeader(
      first.headers.get("PAYMENT-RESPONSE") ?? "",
    );

    const retry = await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });
    expect(retry.status).toBe(200);
    expect(await retry.json()).toEqual(firstBody);
    const retrySettlement = decodePaymentResponseHeader(
      retry.headers.get("PAYMENT-RESPONSE") ?? "",
    );

    expect(retrySettlement.transaction).toBe(firstSettlement.transaction);
    expect(facilitator.settlements).toHaveLength(1);
    expect(receipts).toHaveLength(1);
  });

  it("charges again for a different Idempotency-Key", async () => {
    const pay = payingFetch(app, "0.0.1111");
    await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": randomUUID() },
    });
    await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": randomUUID() },
    });
    expect(facilitator.settlements).toHaveLength(2);
    expect(receipts).toHaveLength(2);
  });

  it("refuses to replay a key for a different payer", async () => {
    const key = randomUUID();
    await payingFetch(app, "0.0.1111")(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });

    const other = await payingFetch(app, "0.0.2222")(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });
    expect(other.status).not.toBe(200);
    expect(facilitator.settlements).toHaveLength(1);
  });

  it("never serves a stored result without a payment", async () => {
    const key = randomUUID();
    await payingFetch(app, "0.0.1111")(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });

    const unpaid = await app.request(PAID_REPORT_PATH, { headers: { "Idempotency-Key": key } });
    expect(unpaid.status).toBe(402);
  });

  it("rejects malformed idempotency keys before verifying any payment", async () => {
    const res = await app.request(PAID_REPORT_PATH, { headers: { "Idempotency-Key": "bad key!" } });
    expect(res.status).toBe(400);
    expect(facilitator.verifications).toBe(0);
  });

  it("does not record a receipt or keep the key when settlement fails", async () => {
    facilitator.failSettle = true;
    const key = randomUUID();
    const pay = payingFetch(app, "0.0.1111");

    const failed = await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });
    expect(failed.status).toBe(402);
    expect(receipts).toHaveLength(0);

    facilitator.failSettle = false;
    const retry = await pay(`http://gateway${PAID_REPORT_PATH}`, {
      headers: { "Idempotency-Key": key },
    });
    expect(retry.status).toBe(200);
    expect(facilitator.settlements).toHaveLength(1);
  });
});
