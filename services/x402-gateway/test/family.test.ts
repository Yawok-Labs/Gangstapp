import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { beforeEach, describe, expect, it } from "vitest";

import { createGateway } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { CommissionDesk, fetchAgentFacts } from "../src/family/commission.js";
import { operatorKeyMatches, sha256Hex } from "../src/family/operator.js";
import { FamilyState } from "../src/family/state.js";
import { type TreasuryRail, Treasurer } from "../src/family/treasury.js";
import { MemoryIdempotencyStore } from "../src/idempotency.js";
import type { PaidCompletion, ReportSummary } from "../src/inference/summary.js";
import { silentLogger } from "../src/logger.js";
import type { AccountDataSource } from "../src/reports/accountHealth.js";

import { FakeFacilitator } from "./fakeFacilitator.js";

const OPERATOR_KEY = "family-operator-key-for-tests";
const ACCOUNTS = { augusto: "0.0.9001", ottavio: "0.0.7001", lenny: "0.0.9002", fiore: "0.0.9003" };

const amount = (hbar: string) => ({ tinybar: "0", hbar });
const summary = {
  revenue: { external: amount("0.1"), team: amount("2.3") },
  expenses: { operating: amount("1.5"), byCategory: { x402_input: amount("0.18") } },
  profit: { operating: amount("0.9") },
  sales: { external: 1 },
  ledgerBalance: amount("36.68"),
};
const ledgerApi = ((url: string) =>
  Promise.resolve(
    url.includes("/ledger/summary") ? Response.json(summary) : new Response("", { status: 404 }),
  )) as unknown as typeof fetch;

function fakeCompletion(): PaidCompletion & { calls: unknown[] } {
  const calls: unknown[] = [];
  return {
    calls,
    complete(_prompt, facts) {
      calls.push(facts);
      const result: ReportSummary = {
        status: "ok",
        text: "Ottavio earns; the family is profitable before setup.",
        model: "m",
        provider: "Rhizo",
        cost: { asset: "HBAR", tinybar: "6000000", hbar: "0.06" },
        payment: {
          transactionId: "0.0.1@1.1",
          hashscanUrl: "https://hashscan.io/testnet/transaction/0.0.1@1.1",
        },
        note: "",
      };
      return Promise.resolve(result);
    },
  };
}

const source: AccountDataSource = {
  exists: () => Promise.resolve(true),
  load: (id) =>
    Promise.resolve({
      info: { account: id, balance: { balance: 1 } },
      transactions: [],
      truncated: false,
    }),
};

describe("operator key", () => {
  it("matches only the key whose SHA-256 is configured", () => {
    const hash = sha256Hex(OPERATOR_KEY);
    expect(operatorKeyMatches(OPERATOR_KEY, hash)).toBe(true);
    expect(operatorKeyMatches("wrong-key", hash)).toBe(false);
  });
});

describe("family routes", () => {
  let state: FamilyState;
  let completion: ReturnType<typeof fakeCompletion>;
  let app: Awaited<ReturnType<typeof createGateway>>;

  beforeEach(async () => {
    state = await FamilyState.load(join(await mkdtemp(join(tmpdir(), "family-")), "state.json"));
    completion = fakeCompletion();
    const desk = await CommissionDesk.open({
      apiUrl: "https://api.test",
      accounts: ACCOUNTS,
      completion,
      logger: silentLogger,
      fetch: ledgerApi,
    });
    app = await createGateway({
      config: loadConfig({
        X402_PAY_TO_ACCOUNT_ID: "0.0.5005",
        AGENT_ACCOUNT_ID: ACCOUNTS.ottavio,
        AUGUSTO_ACCOUNT_ID: ACCOUNTS.augusto,
        LENNY_ACCOUNT_ID: ACCOUNTS.lenny,
        OPERATOR_KEY_SHA256: sha256Hex(OPERATOR_KEY),
      }),
      facilitator: new FakeFacilitator(),
      idempotency: new MemoryIdempotencyStore(),
      receipts: { record: async () => undefined },
      logger: silentLogger,
      reportSource: source,
      family: { state, desk },
    });
  });

  const asOperator = (path: string, key = OPERATOR_KEY, headers: Record<string, string> = {}) =>
    app.request(path, { method: "POST", headers: { Authorization: `Bearer ${key}`, ...headers } });

  it("lists the family with honest statuses", async () => {
    const body = (await (await app.request("/api/v1/family")).json()) as {
      agents: { id: string; status: string; account: string | null }[];
    };
    expect(body.agents.map((a) => [a.id, a.status])).toEqual([
      ["augusto", "active"],
      ["ottavio", "active"],
      ["lenny", "active"],
      ["fiore", "not_set_up"],
    ]);
  });

  it("refuses owner actions without the operator key", async () => {
    expect((await asOperator("/api/v1/family/agents/ottavio/pause", "nope")).status).toBe(401);
    expect(
      (await app.request("/api/v1/family/agents/ottavio/pause", { method: "POST" })).status,
    ).toBe(401);
    expect(state.isPaused("ottavio")).toBe(false);
  });

  it("pausing Ottavio stops its paid report before any payment, and resume restores it", async () => {
    expect((await asOperator("/api/v1/family/agents/ottavio/pause")).status).toBe(200);
    const paused = await app.request("/api/v1/reports/account-health?account=0.0.4242");
    expect(paused.status).toBe(503);
    expect(paused.headers.get("PAYMENT-REQUIRED")).toBeNull();

    // The decision survives a restart.
    const reloaded = await FamilyState.load((state as unknown as { file: string }).file);
    expect(reloaded.isPaused("ottavio")).toBe(true);

    await asOperator("/api/v1/family/agents/ottavio/resume");
    expect((await app.request("/api/v1/reports/account-health?account=0.0.4242")).status).toBe(402);
  });

  it("commissions a books review once per idempotency key", async () => {
    const headers = { "Idempotency-Key": "commission-0001" };
    const first = await asOperator("/api/v1/family/commissions", OPERATOR_KEY, headers);
    expect(first.status).toBe(201);
    const again = await asOperator("/api/v1/family/commissions", OPERATOR_KEY, headers);
    expect(again.status).toBe(200);
    expect(((await again.json()) as { replayed: boolean }).replayed).toBe(true);
    expect(completion.calls).toHaveLength(1);
    expect(completion.calls[0]).toMatchObject({
      family: expect.arrayContaining([
        expect.objectContaining({ agent: "augusto", balanceHbar: "36.68" }),
      ]) as unknown,
    });
  });
});

describe("Fiore's facts", () => {
  it("reads only numbers from the ledger API", async () => {
    expect(await fetchAgentFacts("https://api.test", "ottavio", "0.0.7001", ledgerApi)).toEqual({
      agent: "ottavio",
      balanceHbar: "36.68",
      revenueFromOtherTeamsHbar: "0.1",
      revenueFromOwnBuyerHbar: "2.3",
      inferenceBoughtHbar: "0.18",
      operatingCostsHbar: "1.5",
      operatingProfitHbar: "0.9",
      salesToOtherTeams: 1,
    });
  });
});

describe("Augusto's treasury", () => {
  const policy = {
    minTinybar: 300_000_000n,
    targetTinybar: 800_000_000n,
    dailyLimitTinybar: 1_000_000_000n,
    reserveTinybar: 1_000_000_000n,
  };

  function rail(balances: Record<string, bigint>): TreasuryRail & { sent: [string, bigint][] } {
    const sent: [string, bigint][] = [];
    return {
      sent,
      balanceOf: (account) => Promise.resolve(balances[account] ?? 0n),
      transfer(to, tinybar) {
        sent.push([to, tinybar]);
        balances[to] = (balances[to] ?? 0n) + tinybar;
        balances[ACCOUNTS.augusto] = (balances[ACCOUNTS.augusto] ?? 0n) - tinybar;
        return Promise.resolve(`tx-${sent.length}`);
      },
    };
  }

  it("tops up agents below the minimum to the target, within its limits", async () => {
    const r = rail({
      [ACCOUNTS.augusto]: 3_000_000_000n,
      [ACCOUNTS.lenny]: 100_000_000n,
      [ACCOUNTS.fiore]: 900_000_000n,
    });
    const treasurer = new Treasurer({
      treasuryAccount: ACCOUNTS.augusto,
      beneficiaries: { lenny: ACCOUNTS.lenny, fiore: ACCOUNTS.fiore },
      policy,
      rail: r,
      state: await FamilyState.load(),
      logger: silentLogger,
    });
    expect((await treasurer.tick()).map((t) => [t.agent, t.tinybar])).toEqual([
      ["lenny", "700000000"],
    ]);
    expect(await treasurer.tick()).toEqual([]);
  });

  it("never breaks its daily limit or its own reserve, and does nothing while paused", async () => {
    const state = await FamilyState.load();
    const r = rail({
      [ACCOUNTS.augusto]: 1_500_000_000n,
      [ACCOUNTS.lenny]: 0n,
      [ACCOUNTS.fiore]: 0n,
    });
    const treasurer = new Treasurer({
      treasuryAccount: ACCOUNTS.augusto,
      beneficiaries: { lenny: ACCOUNTS.lenny, fiore: ACCOUNTS.fiore },
      policy,
      rail: r,
      state,
      logger: silentLogger,
    });
    await state.setPaused("augusto", true);
    expect(await treasurer.tick()).toEqual([]);
    await state.setPaused("augusto", false);
    // 8 ℏ would leave Augusto with 7 ℏ, under his 10 ℏ reserve: refused.
    expect(await treasurer.tick()).toEqual([]);
    expect(r.sent).toEqual([]);
  });
});
