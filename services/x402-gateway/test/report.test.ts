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
import type { AccountData, AccountDataSource } from "../src/reports/accountHealth.js";

import { FakeFacilitator } from "./fakeFacilitator.js";

const AGENT = "0.0.7001";
const PRICE = "10000000";

type Gateway = Awaited<ReturnType<typeof createGateway>>;

const accountData = (account: string): AccountData => ({
  info: { account, balance: { balance: 100_000_000 } },
  transactions: [],
  truncated: false,
});

class FakeSource implements AccountDataSource {
  known = new Set([AGENT, "0.0.4242"]);
  failLoads = false;
  async exists(id: string) {
    return this.known.has(id);
  }
  async load(id: string) {
    if (this.failLoads) throw new Error("mirror down");
    return this.known.has(id) ? accountData(id) : undefined;
  }
}

function payingFetch(app: Gateway) {
  const signer = createClientHederaSigner("0.0.1111", PrivateKey.generateECDSA(), {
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

describe("account health report", () => {
  let facilitator: FakeFacilitator;
  let source: FakeSource;
  let app: Gateway;

  beforeEach(async () => {
    facilitator = new FakeFacilitator();
    source = new FakeSource();
    app = await createGateway({
      config: loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", AGENT_ACCOUNT_ID: AGENT }),
      facilitator,
      idempotency: new MemoryIdempotencyStore(),
      receipts: { record: async () => undefined },
      logger: silentLogger,
      reportSource: source,
    });
  });

  it("serves a free sample of the agent's own account", async () => {
    const res = await app.request("/api/v1/reports/account-health/sample");
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      sample: true,
      price: { tinybar: PRICE, hbar: "0.1" },
      report: { kind: "gangstapp.account-health", account: AGENT },
    });
  });

  it("asks 0.1 HBAR to the agent for any account", async () => {
    const res = await app.request("/api/v1/reports/account-health?account=0.0.4242");
    expect(res.status).toBe(402);
    const required = decodePaymentRequiredHeader(res.headers.get("PAYMENT-REQUIRED") ?? "");
    expect(required.accepts[0]).toMatchObject({ payTo: AGENT, asset: "0.0.0", amount: PRICE });
  });

  it("rejects invalid or unknown accounts before asking for payment", async () => {
    expect((await app.request("/api/v1/reports/account-health")).status).toBe(400);
    expect((await app.request("/api/v1/reports/account-health?account=0.0.9")).status).toBe(404);
  });

  it("charges once and returns the report", async () => {
    const res = await payingFetch(app)(
      "http://gateway/api/v1/reports/account-health?account=0.0.4242",
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      account: "0.0.4242",
      hbar: { net: { tinybar: "0" } },
    });
    expect(facilitator.settlements).toHaveLength(1);
  });

  it("adds the AI summary to paid reports only, never to the free sample", async () => {
    const summarized: string[] = [];
    const withSummary = await createGateway({
      config: loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", AGENT_ACCOUNT_ID: AGENT }),
      facilitator,
      idempotency: new MemoryIdempotencyStore(),
      receipts: { record: async () => undefined },
      logger: silentLogger,
      reportSource: source,
      reportSummarizer: {
        summarize: async (report) => {
          summarized.push(report.account);
          return { status: "unavailable", reason: "budget_exhausted", note: "test" };
        },
      },
    });
    const paid = await payingFetch(withSummary)(
      "http://gateway/api/v1/reports/account-health?account=0.0.4242",
    );
    expect(await paid.json()).toMatchObject({
      account: "0.0.4242",
      aiSummary: { status: "unavailable" },
    });
    const sample = await withSummary.request("/api/v1/reports/account-health/sample");
    expect(await sample.json()).not.toHaveProperty("report.aiSummary");
    expect(summarized).toEqual(["0.0.4242"]);
  });

  it("does not charge when the report cannot be built", async () => {
    source.failLoads = true;
    const res = await payingFetch(app)(
      "http://gateway/api/v1/reports/account-health?account=0.0.4242",
    );
    expect(res.status).toBe(503);
    expect(facilitator.settlements).toHaveLength(0);
  });
});
