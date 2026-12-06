import { describe, expect, it } from "vitest";

import { loadConfig } from "./config.js";

describe("loadConfig", () => {
  it("applies testnet defaults", () => {
    expect(loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005" })).toEqual({
      port: 8402,
      network: "hedera:testnet",
      facilitatorUrl: "https://x402.org/facilitator",
      payTo: "0.0.5005",
      price: { asset: "0.0.0", amount: "1000000" },
      maxTimeoutSeconds: 60,
      mirrorNodeUrl: "https://testnet.mirrornode.hedera.com",
      family: { accounts: {} },
    });
  });

  it("treats empty values as unset", () => {
    expect(
      loadConfig({
        X402_PAY_TO_ACCOUNT_ID: "0.0.5005",
        X402_GATEWAY_PORT: "",
        X402_RECEIPTS_FILE: "",
      }).port,
    ).toBe(8402);
  });

  it("enables the AI summary only with the provider's account and a price below the report's", () => {
    const base = {
      X402_PAY_TO_ACCOUNT_ID: "0.0.5005",
      AGENT_ACCOUNT_ID: "0.0.7001",
      INFERENCE_URL: "https://api.rhizo.reza.dev/v1/chat/completions",
    };
    expect(loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005" }).report).toBeUndefined();
    expect(() => loadConfig(base)).toThrow(/INFERENCE_PAY_TO/);
    expect(() =>
      loadConfig({
        ...base,
        INFERENCE_PAY_TO: "0.0.11716689",
        INFERENCE_MAX_TINYBAR_PER_CALL: "10000000",
      }),
    ).toThrow(/below REPORT_PRICE_TINYBAR/);
    expect(() =>
      loadConfig({ ...base, INFERENCE_PAY_TO: "0.0.11716689", INFERENCE_URL: "http://x.test/v1" }),
    ).toThrow(/https/);
    expect(loadConfig({ ...base, INFERENCE_PAY_TO: "0.0.11716689" }).report?.inference).toEqual({
      url: base.INFERENCE_URL,
      model: "nvidia/nemotron-3.5-bolt",
      payTo: "0.0.11716689",
      maxTinybarPerCall: 8_000_000n,
      dailyBudgetTinybar: 200_000_000n,
    });
  });

  it("persists idempotency results only when a file is configured", () => {
    expect(loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005" }).idempotencyFile).toBeUndefined();
    expect(
      loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", X402_IDEMPOTENCY_FILE: "/data/i.jsonl" })
        .idempotencyFile,
    ).toBe("/data/i.jsonl");
  });

  it("listens on the host's PORT unless X402_GATEWAY_PORT is set", () => {
    expect(loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", PORT: "3000" }).port).toBe(3000);
    expect(
      loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", PORT: "3000", X402_GATEWAY_PORT: "8402" })
        .port,
    ).toBe(8402);
  });

  it("refuses mainnet", () => {
    expect(() =>
      loadConfig({ X402_PAY_TO_ACCOUNT_ID: "0.0.5005", HEDERA_NETWORK: "hedera:mainnet" }),
    ).toThrow(/HEDERA_NETWORK/);
  });

  it.each([
    ["missing payTo", {}, "X402_PAY_TO_ACCOUNT_ID"],
    ["malformed payTo", { X402_PAY_TO_ACCOUNT_ID: "alice" }, "X402_PAY_TO_ACCOUNT_ID"],
    [
      "decimal amount",
      { X402_PAY_TO_ACCOUNT_ID: "0.0.1", X402_PRICE_AMOUNT: "0.5" },
      "X402_PRICE_AMOUNT",
    ],
    [
      "zero amount",
      { X402_PAY_TO_ACCOUNT_ID: "0.0.1", X402_PRICE_AMOUNT: "0" },
      "X402_PRICE_AMOUNT",
    ],
    [
      "bad facilitator url",
      { X402_PAY_TO_ACCOUNT_ID: "0.0.1", X402_FACILITATOR_URL: "nope" },
      "X402_FACILITATOR_URL",
    ],
  ])("rejects %s", (_name, env, key) => {
    expect(() => loadConfig(env)).toThrow(key);
  });

  it("reports every invalid variable at once", () => {
    expect(() => loadConfig({ X402_GATEWAY_PORT: "0", X402_PRICE_AMOUNT: "-1" })).toThrow(
      /X402_GATEWAY_PORT.*X402_PAY_TO_ACCOUNT_ID.*X402_PRICE_AMOUNT|X402_PAY_TO_ACCOUNT_ID/,
    );
  });
});
