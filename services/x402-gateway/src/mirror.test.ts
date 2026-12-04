import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { checkTransfer, fetchMirrorTransaction, type MirrorTransaction } from "./mirror.js";

const fixture = JSON.parse(
  readFileSync(new URL("../test/fixtures/mirror-hbar-transfer.json", import.meta.url), "utf8"),
) as {
  transactions: MirrorTransaction[];
};
const tx = fixture.transactions[0] as MirrorTransaction;
const expected = { payTo: "0.0.5005", asset: "0.0.0", amount: "1000000", payer: "0.0.1111" };

describe("checkTransfer", () => {
  it("accepts a successful transfer with the exact amount to payTo", () => {
    expect(checkTransfer(tx, expected)).toMatchObject({ ok: true, problems: [] });
  });

  it("flags a failed transaction", () => {
    expect(
      checkTransfer({ ...tx, result: "INSUFFICIENT_PAYER_BALANCE" }, expected).problems[0],
    ).toMatch(/INSUFFICIENT_PAYER_BALANCE/);
  });

  it("flags a wrong recipient, amount or asset", () => {
    expect(checkTransfer(tx, { ...expected, payTo: "0.0.7777" }).ok).toBe(false);
    expect(checkTransfer(tx, { ...expected, amount: "2000000" }).ok).toBe(false);
    expect(checkTransfer(tx, { ...expected, asset: "0.0.429274" }).ok).toBe(false);
  });

  it("flags a payer that was not debited", () => {
    expect(checkTransfer(tx, { ...expected, payer: "0.0.2222" }).problems[0]).toMatch(
      /payer 0.0.2222/,
    );
  });

  it("reads HTS token transfers", () => {
    const usdc: MirrorTransaction = {
      ...tx,
      transfers: [],
      token_transfers: [
        { token_id: "0.0.429274", account: "0.0.1111", amount: -10000 },
        { token_id: "0.0.429274", account: "0.0.5005", amount: 10000 },
      ],
    };
    expect(
      checkTransfer(usdc, {
        payTo: "0.0.5005",
        asset: "0.0.429274",
        amount: "10000",
        payer: "0.0.1111",
      }).ok,
    ).toBe(true);
  });
});

describe("fetchMirrorTransaction", () => {
  it("polls through 404 until the mirror node has the transaction", async () => {
    const doFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("{}", { status: 404 }))
      .mockResolvedValueOnce(Response.json(fixture));

    const found = await fetchMirrorTransaction(
      "0.0.9000@1700000000.000000001",
      { baseUrl: "https://mirror.test/", fetch: doFetch },
      1,
    );

    expect(found.transaction_id).toBe("0.0.9000-1700000000-000000001");
    expect(doFetch).toHaveBeenCalledTimes(2);
    expect(doFetch.mock.calls[0]?.[0] as string).toBe(
      "https://mirror.test/api/v1/transactions/0.0.9000-1700000000-000000001",
    );
  });

  it("fails fast on server errors", async () => {
    const doFetch = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 500 }));
    await expect(
      fetchMirrorTransaction("0.0.1@1.2", { baseUrl: "https://mirror.test", fetch: doFetch }),
    ).rejects.toThrow(/500/);
  });

  it("gives up after the timeout", async () => {
    const doFetch = vi
      .fn<typeof fetch>()
      .mockImplementation(async () => new Response("{}", { status: 404 }));
    await expect(
      fetchMirrorTransaction(
        "0.0.1@1.2",
        { baseUrl: "https://mirror.test", fetch: doFetch, timeoutMs: 5 },
        10,
      ),
    ).rejects.toThrow(/not found/);
  });
});
