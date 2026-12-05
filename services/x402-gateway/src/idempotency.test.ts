import { describe, expect, it } from "vitest";

import { MemoryIdempotencyStore, idempotencyId, isValidIdempotencyKey } from "./idempotency.js";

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
});
