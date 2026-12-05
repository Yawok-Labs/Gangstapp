import { describe, expect, it } from "vitest";

import { Inventory, mirrorCollectionReader, type CollectionReader } from "./inventory.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function fakeMirror(routes: Record<string, unknown>): typeof fetch {
  return async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const body = routes[url.pathname + url.search];
    return body === undefined ? json({}, 404) : json(body);
  };
}

describe("mirrorCollectionReader", () => {
  const base = "https://mirror.test";

  it("follows pagination when reading holdings", async () => {
    const reader = mirrorCollectionReader(
      base,
      fakeMirror({
        "/api/v1/tokens/0.0.7/nfts?limit=100&order=asc": {
          nfts: [{ serial_number: 1, account_id: "0.0.1", deleted: false }],
          links: { next: "/api/v1/tokens/0.0.7/nfts?limit=100&order=asc&serialnumber=gt:1" },
        },
        "/api/v1/tokens/0.0.7/nfts?limit=100&order=asc&serialnumber=gt:1": {
          nfts: [{ serial_number: 2, account_id: "0.0.2", deleted: false }],
          links: { next: null },
        },
      }),
    );
    expect(await reader.holdings("0.0.7")).toEqual([
      { serial: 1, owner: "0.0.1", deleted: false },
      { serial: 2, owner: "0.0.2", deleted: false },
    ]);
  });

  it("accepts associated buyers only, not automatic association", async () => {
    const reader = mirrorCollectionReader(
      base,
      fakeMirror({
        "/api/v1/accounts/0.0.10": { max_automatic_token_associations: -1 },
        "/api/v1/accounts/0.0.10/tokens?token.id=0.0.7": { tokens: [{ token_id: "0.0.7" }] },
        "/api/v1/accounts/0.0.11": { max_automatic_token_associations: -1 },
        "/api/v1/accounts/0.0.11/tokens?token.id=0.0.7": { tokens: [] },
      }),
    );
    expect(await reader.canReceive("0.0.10", "0.0.7")).toEqual({ ok: true });
    const auto = await reader.canReceive("0.0.11", "0.0.7");
    expect(auto.ok).toBe(false);
    expect(auto.reason).toContain("TokenAssociateTransaction");
    expect((await reader.canReceive("0.0.12", "0.0.7")).reason).toContain("not found");
  });
});

describe("Inventory", () => {
  const reader: CollectionReader = {
    holdings: async () => [
      { serial: 1, owner: "0.0.100", deleted: false },
      { serial: 2, owner: "0.0.555", deleted: false },
    ],
    canReceive: async () => ({ ok: true }),
  };

  it("derives status from on-chain ownership and reservations, which expire", async () => {
    let now = 0;
    const inventory = new Inventory({
      tokenId: "0.0.7",
      treasury: "0.0.100",
      reader,
      webOrigin: "https://web.test",
      reservationMs: 1_000,
      now: () => now,
    });
    expect((await inventory.card(2))?.status).toBe("sold");
    expect(await inventory.reserve(1, "0.0.200", "k1")).toBeUndefined();
    expect((await inventory.card(1))?.status).toBe("reserved");
    expect(await inventory.reserve(1, "0.0.300", "k2")).toMatchObject({ code: "card_reserved" });
    now = 2_000;
    expect((await inventory.card(1))?.status).toBe("available");
    expect(await inventory.reserve(1, "0.0.100", "k3")).toMatchObject({ code: "buyer_is_agent" });
  });
});
