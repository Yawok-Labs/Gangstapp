import { x402ResourceServer } from "@x402/core/server";
import { PrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/server";
import { paymentMiddleware } from "@x402/hono";
import { Hono } from "hono";
import { beforeEach, describe, expect, it } from "vitest";

import {
  cleanSummary,
  DailyBudget,
  type InferenceSettings,
  rhizoSummarizer,
  summaryFacts,
} from "../src/inference/summary.js";
import { silentLogger } from "../src/logger.js";
import { type AccountReport, buildAccountReport } from "../src/reports/accountHealth.js";

import { FakeFacilitator } from "./fakeFacilitator.js";

const PROVIDER = "0.0.11716689";
const AGENT = "0.0.7001";
const PRICE = "6123675"; // Rhizo's testnet HBAR price for $0.003 (observed 2026-12-06)
const URL = "https://provider.test/v1/chat/completions";

const report: AccountReport = buildAccountReport(
  {
    info: { account: "0.0.4242", balance: { balance: 500_000_000 } },
    transactions: [],
    truncated: false,
  },
  { network: "hedera:testnet", mirrorNodeUrl: "https://mirror.test" },
);

/** A provider like Rhizo: x402-protected chat completions on hedera:testnet. */
async function fakeProvider(options: { payTo?: string; price?: string; reply?: string }) {
  const facilitator = new FakeFacilitator();
  const server = new x402ResourceServer(facilitator).register(
    "hedera:testnet",
    new ExactHederaScheme(),
  );
  await server.initialize();
  const app = new Hono();
  const prompts: unknown[] = [];
  app.use(
    paymentMiddleware(
      {
        "POST /v1/chat/completions": {
          accepts: [
            {
              scheme: "exact",
              network: "hedera:testnet",
              payTo: options.payTo ?? PROVIDER,
              price: { amount: options.price ?? PRICE, asset: "0.0.0" },
              maxTimeoutSeconds: 60,
            },
          ],
        },
      },
      server,
      undefined,
      undefined,
      false,
    ),
  );
  app.post("/v1/chat/completions", async (c) => {
    prompts.push(await c.req.json());
    return c.json({
      model: "nvidia/nemotron-3.5-bolt",
      choices: [
        { message: { content: options.reply ?? "The account holds 5 HBAR. No warnings." } },
      ],
    });
  });
  const viaApp = ((input: Request | string | URL, init?: RequestInit) =>
    app.request(input instanceof Request ? input : input.toString(), init)) as typeof fetch;
  return { facilitator, prompts, fetch: viaApp };
}

const settings = (overrides: Partial<InferenceSettings> = {}): InferenceSettings => ({
  url: URL,
  model: "nvidia/nemotron-3.5-bolt",
  payTo: PROVIDER,
  maxTinybarPerCall: 8_000_000n,
  dailyBudgetTinybar: 200_000_000n,
  ...overrides,
});

function summarizer(provider: { fetch: typeof fetch }, overrides?: Partial<InferenceSettings>) {
  return rhizoSummarizer({
    settings: settings(overrides),
    agentAccountId: AGENT,
    agentKey: PrivateKey.generateECDSA(),
    logger: silentLogger,
    fetch: provider.fetch,
  });
}

describe("AI summary bought by the agent", () => {
  let provider: Awaited<ReturnType<typeof fakeProvider>>;

  beforeEach(async () => {
    provider = await fakeProvider({});
  });

  it("pays the provider once from the agent's account and returns the summary with evidence", async () => {
    const summary = await summarizer(provider).summarize(report);

    expect(summary).toMatchObject({
      status: "ok",
      text: "The account holds 5 HBAR. No warnings.",
      cost: { asset: "HBAR", tinybar: PRICE, hbar: "0.06123675" },
    });
    expect(provider.facilitator.settlements).toHaveLength(1);
    if (summary.status === "ok") {
      expect(summary.payment.hashscanUrl).toContain(summary.payment.transactionId);
    }
  });

  it("sends only the report's numbers to the model", async () => {
    await summarizer(provider).summarize(report);
    const body = provider.prompts[0] as { messages: { role: string; content: string }[] };
    expect(JSON.parse(body.messages[1]?.content ?? "")).toEqual(summaryFacts(report));
  });

  it("refuses to pay an unexpected account", async () => {
    const other = await fakeProvider({ payTo: "0.0.666" });
    const summary = await summarizer(other).summarize(report);
    expect(summary).toMatchObject({ status: "unavailable", reason: "provider_error" });
    expect(other.facilitator.settlements).toHaveLength(0);
  });

  it("refuses a price above the per-call limit", async () => {
    const pricey = await fakeProvider({ price: "9000000" });
    const summary = await summarizer(pricey).summarize(report);
    expect(summary.status).toBe("unavailable");
    expect(pricey.facilitator.settlements).toHaveLength(0);
  });

  it("stops buying when the daily budget is used up", async () => {
    const tight = summarizer(provider, { dailyBudgetTinybar: 10_000_000n });
    expect((await tight.summarize(report)).status).toBe("ok");
    // 0.08 ℏ is reserved per call and 0.0612 ℏ was spent: 0.0388 ℏ left, not enough.
    expect(await tight.summarize(report)).toMatchObject({ reason: "budget_exhausted" });
    expect(provider.facilitator.settlements).toHaveLength(1);
  });

  it("returns unavailable when the provider answers with an empty completion", async () => {
    const empty = await fakeProvider({ reply: "   " });
    expect(await summarizer(empty).summarize(report)).toMatchObject({
      status: "unavailable",
      reason: "provider_error",
    });
  });
});

describe("summary helpers", () => {
  it("strips reasoning blocks and control characters, and bounds the length", () => {
    expect(cleanSummary("<think>plan</think> Hello\u0007 world\n")).toBe("Hello world");
    expect(cleanSummary("x".repeat(2000))).toHaveLength(700);
  });

  it("resets the budget each UTC day and refunds unspent reservations", () => {
    let now = new Date("2026-12-06T10:00:00Z");
    const budget = new DailyBudget(10n, () => now);
    expect(budget.reserve(8n)).toBe(true);
    expect(budget.reserve(8n)).toBe(false);
    budget.refund(6n);
    expect(budget.reserve(8n)).toBe(true);
    now = new Date("2026-12-07T00:00:01Z");
    expect(budget.spentToday).toBe(0n);
  });
});
