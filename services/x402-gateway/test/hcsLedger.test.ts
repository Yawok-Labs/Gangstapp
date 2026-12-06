import { describe, expect, it } from "vitest";

import {
  type ApiLedgerEntry,
  HCS_SUBMIT_TX,
  LedgerPublisher,
  ledgerMessages,
  timestampNs,
  topicCursor,
  type TopicSink,
} from "../src/hcs/ledgerPublisher.js";
import { loadConfig } from "../src/config.js";
import { silentLogger } from "../src/logger.js";

const AGENT = "0.0.11750901";

function entry(ts: string, overrides: Partial<ApiLedgerEntry> = {}): ApiLedgerEntry {
  return {
    transactionId: `0.0.9-${ts.replace(".", "-")}`,
    consensusTimestamp: ts,
    consensusAt: "2026-12-06T04:52:42Z",
    leg: "flow",
    kind: "revenue",
    category: "x402_payment",
    amount: { tinybar: "10000000" },
    counterparty: "0.0.10486953",
    counterpartyIsTeam: true,
    txName: "CRYPTOTRANSFER",
    ...overrides,
  };
}

function recordingSink(): TopicSink & { messages: string[] } {
  const messages: string[] = [];
  return {
    messages,
    submit(message) {
      messages.push(message);
      return Promise.resolve(`0.0.11750901@${messages.length}.0`);
    },
  };
}

const api = (entries: ApiLedgerEntry[]) =>
  (() => Promise.resolve(Response.json({ entries }))) as unknown as typeof fetch;

describe("ledgerMessages", () => {
  it("compares consensus timestamps exactly", () => {
    expect(timestampNs("1796532762.000000002")).toBeGreaterThan(
      timestampNs("1796532762.000000001"),
    );
    expect(timestampNs("10.5")).toBe(10_500_000_000n);
  });

  it("publishes one message per transaction, oldest first, after the cursor", () => {
    const fee = entry("200.000000001", { leg: "fee", kind: "expense", category: "fee_delivery" });
    const messages = ledgerMessages(
      AGENT,
      [
        entry("300.1"),
        fee,
        entry("200.000000001", { transactionId: fee.transactionId }),
        entry("100.0"),
      ],
      "100.0",
    );
    expect(messages.map((m) => m.timestamp)).toEqual(["200.000000001", "300.1"]);
    const first = JSON.parse(messages[0]?.body ?? "") as { schema: string; legs: unknown[] };
    expect(first.schema).toBe("gangstapp.ledger/2");
    expect(first.legs).toHaveLength(2);
  });

  it("never republishes its own HCS submissions", () => {
    expect(ledgerMessages(AGENT, [entry("5.0", { txName: HCS_SUBMIT_TX })], undefined)).toEqual([]);
  });

  it("stays well under the 1 KiB HCS chunk size", () => {
    const [message] = ledgerMessages(AGENT, [entry("1.0")], undefined);
    expect(Buffer.byteLength(message?.body ?? "")).toBeLessThan(1024);
  });
});

describe("LedgerPublisher", () => {
  it("continues from the last message on the topic after a restart", async () => {
    const sink = recordingSink();
    const entries = [entry("2.0"), entry("1.0")];
    const first = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 10,
      cursor: () => Promise.resolve(undefined),
      fetch: api(entries),
    });
    expect(await first.publishOnce()).toBe(2);

    // A new process reads the topic: its newest message carries ts "2.0".
    const last = Buffer.from(sink.messages.at(-1) ?? "").toString("base64");
    const mirror = ((url: string) =>
      Promise.resolve(
        url.includes("/topics/0.0.777/messages")
          ? Response.json({ messages: [{ message: last }] })
          : Response.json({ entries: [entry("3.0"), ...entries] }),
      )) as unknown as typeof fetch;
    const restarted = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 10,
      cursor: topicCursor("https://mirror.test", "0.0.777", mirror),
      fetch: mirror,
    });
    expect(await restarted.publishOnce()).toBe(1);
    expect(sink.messages).toHaveLength(3);
  });

  it("publishes nothing when the topic cursor can't be read", async () => {
    const sink = recordingSink();
    const down = (() =>
      Promise.resolve(new Response("", { status: 503 }))) as unknown as typeof fetch;
    const publisher = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 10,
      cursor: topicCursor("https://mirror.test", "0.0.777", down),
      fetch: api([entry("1.0")]),
    });
    await expect(publisher.publishOnce()).rejects.toThrow(/mirror node/);
    expect(sink.messages).toHaveLength(0);
  });

  it("stops at the daily cap and resumes the next UTC day", async () => {
    let now = new Date("2026-12-06T10:00:00Z");
    const sink = recordingSink();
    const publisher = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 2,
      cursor: () => Promise.resolve(undefined),
      fetch: api([entry("3.0"), entry("2.0"), entry("1.0")]),
      now: () => now,
    });
    expect(await publisher.publishOnce()).toBe(2);
    expect(await publisher.publishOnce()).toBe(0);
    now = new Date("2026-12-07T00:00:01Z");
    expect(await publisher.publishOnce()).toBe(1);
  });

  it("keeps the cursor on a failed submission so the message is retried", async () => {
    let fail = true;
    const sent: string[] = [];
    const sink: TopicSink = {
      submit(message) {
        if (fail) return Promise.reject(new Error("BUSY"));
        sent.push(message);
        return Promise.resolve("ok");
      },
    };
    const publisher = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 10,
      cursor: () => Promise.resolve(undefined),
      fetch: api([entry("1.0")]),
    });
    await expect(publisher.publishOnce()).rejects.toThrow("BUSY");
    fail = false;
    expect(await publisher.publishOnce()).toBe(1);
  });

  it("pages back through the ledger API until it reaches the cursor", async () => {
    const sink = recordingSink();
    const urls: string[] = [];
    const paged = ((url: string) => {
      urls.push(url);
      return Promise.resolve(
        url.includes("before=")
          ? Response.json({ entries: [entry("2.0"), entry("1.0")] })
          : Response.json({
              entries: [entry("4.0"), entry("3.0")],
              next: "/api/v1/agents/x/ledger?before=3.0",
            }),
      );
    }) as unknown as typeof fetch;
    const publisher = new LedgerPublisher({
      apiUrl: "https://api.test",
      accounts: [AGENT],
      sink,
      logger: silentLogger,
      dailyLimit: 10,
      cursor: () => Promise.resolve("1.0"),
      fetch: paged,
    });
    expect(await publisher.publishOnce()).toBe(3);
    expect(urls).toEqual([
      "https://api.test/api/v1/agents/0.0.11750901/ledger?limit=200",
      "https://api.test/api/v1/agents/x/ledger?before=3.0",
    ]);
  });
});

describe("HCS ledger config", () => {
  const base = { X402_PAY_TO_ACCOUNT_ID: "0.0.5005", HCS_LEDGER_TOPIC_ID: "0.0.777" };

  it("needs the agent account and the ledger API", () => {
    expect(() => loadConfig(base)).toThrow(/publisher \(ottavio\).*LEDGER_API_URL/);
    expect(() =>
      loadConfig({ ...base, AGENT_ACCOUNT_ID: AGENT, LEDGER_API_URL: "http://api.example" }),
    ).toThrow(/https/);
  });

  it("builds the settings with safe defaults", () => {
    expect(
      loadConfig({ ...base, AGENT_ACCOUNT_ID: AGENT, LEDGER_API_URL: "https://api.example/" })
        .hcsLedger,
    ).toEqual({
      topicId: "0.0.777",
      publisher: "ottavio",
      agentAccountId: AGENT,
      accounts: [AGENT],
      apiUrl: "https://api.example",
      dailyLimit: 200,
      intervalMs: 60_000,
    });
  });
});
