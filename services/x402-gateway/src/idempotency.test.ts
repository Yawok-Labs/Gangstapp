import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  FileIdempotencyStore,
  MemoryIdempotencyStore,
  idempotencyId,
  isValidIdempotencyKey,
} from "./idempotency.js";

const settlement = { success: true, transaction: "0.0.1@1.2", network: "hedera:testnet" as const };

describe("MemoryIdempotencyStore", () => {
  it("lets only one request claim a key", async () => {
    const store = new MemoryIdempotencyStore();
    expect(await store.begin("k", "0.0.1")).toBe(true);
    expect(await store.begin("k", "0.0.1")).toBe(false);
  });

  it("releases in-flight keys but keeps completed ones", async () => {
    const store = new MemoryIdempotencyStore();
    await store.begin("k", "0.0.1");
    await store.release("k");
    expect(await store.get("k")).toBeUndefined();

    await store.complete("k", {
      payer: "0.0.1",
      settlement,
      contentType: "application/json",
      body: "{}",
    });
    await store.release("k");
    expect((await store.get("k"))?.state).toBe("completed");
  });

  it("expires entries", async () => {
    let now = 0;
    const store = new MemoryIdempotencyStore({
      inFlightTtlMs: 10,
      completedTtlMs: 100,
      now: () => now,
    });
    await store.begin("a", "0.0.1");
    await store.complete("b", {
      payer: "0.0.1",
      settlement,
      contentType: "application/json",
      body: "{}",
    });
    now = 50;
    expect(await store.get("a")).toBeUndefined();
    expect(await store.get("b")).toBeDefined();
    now = 101;
    expect(await store.get("b")).toBeUndefined();
  });
});

describe("FileIdempotencyStore", () => {
  const completed = { payer: "0.0.1", settlement, contentType: "application/json", body: "{}" };

  it("keeps completed results across a restart, but not in-flight markers", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "idem-")), "idempotency.jsonl");
    const store = new FileIdempotencyStore(file);
    await store.complete("done", completed);
    await store.begin("pending", "0.0.1");

    const restarted = new FileIdempotencyStore(file);
    expect(await restarted.get("done")).toMatchObject({ state: "completed", body: "{}" });
    expect(await restarted.get("pending")).toBeUndefined();
  });

  it("drops expired and torn lines when it loads, and compacts the file", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "idem-")), "idempotency.jsonl");
    let now = 0;
    const store = new FileIdempotencyStore(file, { completedTtlMs: 100, now: () => now });
    await store.complete("old", completed);
    now = 50;
    await store.complete("new", completed);
    writeFileSync(file, `${readFileSync(file, "utf8")}{"id":"torn","ent`, "utf8");

    now = 120;
    const restarted = new FileIdempotencyStore(file, { completedTtlMs: 100, now: () => now });
    expect(await restarted.get("old")).toBeUndefined();
    expect(await restarted.get("new")).toMatchObject({ state: "completed" });
    expect(readFileSync(file, "utf8").trim().split("\n")).toHaveLength(1);
  });

  it("starts empty when the file does not exist yet", async () => {
    const file = join(mkdtempSync(join(tmpdir(), "idem-")), "missing.jsonl");
    expect(await new FileIdempotencyStore(file).get("x")).toBeUndefined();
  });
});

describe("idempotency keys", () => {
  it("validates format", () => {
    expect(isValidIdempotencyKey("3f1c2a7e-9b1d-4c1e-8a7e-1f2e3d4c5b6a")).toBe(true);
    expect(isValidIdempotencyKey("short")).toBe(false);
    expect(isValidIdempotencyKey("has spaces in it")).toBe(false);
  });

  it("scopes ids by method and concrete path, ignoring the route pattern", () => {
    const context = (key?: string, routePattern?: string) => ({
      transportContext: {
        request: {
          method: "POST",
          path: "/cards/12/buy",
          ...(routePattern ? { routePattern } : {}),
          adapter: { getHeader: () => key },
        },
      },
    });
    // Verify hooks get routePattern, settle hooks do not: both must give the same id.
    expect(idempotencyId(context("abcdefgh", "/cards/:serial/buy"))).toBe(
      "POST /cards/12/buy\nabcdefgh",
    );
    expect(idempotencyId(context("abcdefgh"))).toBe("POST /cards/12/buy\nabcdefgh");
    expect(idempotencyId(context())).toBeUndefined();
    expect(idempotencyId({})).toBeUndefined();
  });

  it("falls back to the payment-identifier inside the payment", () => {
    const paymentPayload = {
      extensions: {
        "payment-identifier": { info: { required: false, id: "pay_0123456789abcdef" } },
      },
    };
    const request = { method: "GET", path: "/r", adapter: { getHeader: () => undefined } };
    expect(idempotencyId({ transportContext: { request }, paymentPayload })).toBe(
      "GET /r\npay_0123456789abcdef",
    );
    // An invalid id is ignored rather than trusted.
    const bad = { extensions: { "payment-identifier": { info: { required: false, id: "x" } } } };
    expect(idempotencyId({ transportContext: { request }, paymentPayload: bad })).toBeUndefined();
  });
});
