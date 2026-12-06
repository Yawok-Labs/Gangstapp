import { apiUrl, fetchLedger, parseLedgerEntries, parseLedgerSummary } from "./ledger.server";

const amount = (hbar: string) => ({ tinybar: "0", hbar });

/** Shape of GET /api/v1/agents/{account}/ledger/summary (services/api). */
const summary = {
  agent: "0.0.11750901",
  revenue: {
    total: amount("2.3"),
    external: amount("0"),
    roundTrip: amount("0"),
    team: amount("2.3"),
  },
  refunds: amount("0"),
  expenses: {
    operating: amount("1.26590577"),
    setup: amount("63.81759001"),
    byCategory: { x402_input: amount("0.1224735") },
  },
  profit: { operating: amount("1.03409423"), netAfterSetup: amount("-62.78349578") },
  capital: { funding: amount("100"), withdrawals: amount("0") },
  sales: { total: 5, external: 0, roundTrip: 0 },
  ledgerBalance: amount("37.21650422"),
  sync: { lastConsensusAt: "2026-12-06T04:52:42.243033Z", syncedAt: "2026-12-06T05:22:58Z" },
};

const entry = {
  transactionId: "0.0.7162784-1796532753-207891154",
  hashscanUrl: "https://hashscan.io/testnet/transaction/0.0.7162784-1796532753-207891154",
  consensusAt: "2026-12-06T04:52:40.1Z",
  leg: "flow",
  kind: "expense",
  category: "x402_input",
  amount: amount("0.06123675"),
  counterparty: "0.0.11716689",
  counterpartyIsTeam: false,
  eligibleRevenue: false,
  roundTrip: false,
};

describe("apiUrl", () => {
  it("accepts https and localhost origins only", () => {
    expect(apiUrl({ NEXT_PUBLIC_API_URL: "https://gangstapp-api.fly.dev/" })).toBe(
      "https://gangstapp-api.fly.dev",
    );
    expect(apiUrl({ NEXT_PUBLIC_API_URL: "http://api.example" })).toBeUndefined();
    expect(apiUrl({})).toBeUndefined();
  });
});

describe("parseLedgerSummary", () => {
  it("keeps the figures the page shows, including inference spend", () => {
    expect(parseLedgerSummary(summary)).toMatchObject({
      revenue: { external: "0", team: "2.3", roundTrip: "0" },
      expenses: { inference: "0.1224735", setup: "63.81759001" },
      ledgerBalance: "37.21650422",
      sales: { total: 5, external: 0 },
      syncedAt: "2026-12-06T05:22:58Z",
    });
  });

  it("rejects a malformed summary instead of showing partial numbers", () => {
    expect(parseLedgerSummary({ ...summary, ledgerBalance: undefined })).toBeUndefined();
    expect(parseLedgerSummary({ ...summary, revenue: { total: amount("1") } })).toBeUndefined();
    expect(parseLedgerSummary("nope")).toBeUndefined();
  });
});

describe("parseLedgerEntries", () => {
  it("keeps valid entries and drops malformed or non-HashScan ones", () => {
    const parsed = parseLedgerEntries({
      entries: [
        entry,
        { ...entry, amount: undefined },
        { ...entry, hashscanUrl: "https://evil.example" },
      ],
    });
    expect(parsed).toEqual([
      {
        transactionId: entry.transactionId,
        hashscanUrl: entry.hashscanUrl,
        consensusAt: entry.consensusAt,
        leg: "flow",
        kind: "expense",
        category: "x402_input",
        hbar: "0.06123675",
        counterparty: "0.0.11716689",
        counterpartyIsTeam: false,
        eligibleRevenue: false,
        roundTrip: false,
      },
    ]);
    expect(parseLedgerEntries({})).toBeUndefined();
  });
});

describe("fetchLedger", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns undefined without an API URL or when the API is down", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(await fetchLedger()).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();

    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 503 })));
    expect(await fetchLedger()).toBeUndefined();
  });

  it("reads the summary and the latest entries of the agent", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.example");
    const fetchSpy = vi.fn((url: string) =>
      Promise.resolve(Response.json(url.endsWith("/summary") ? summary : { entries: [entry] })),
    );
    vi.stubGlobal("fetch", fetchSpy);
    const ledger = await fetchLedger(10);
    expect(ledger?.summary.ledgerBalance).toBe("37.21650422");
    expect(ledger?.entries).toHaveLength(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://api.example/api/v1/agents/0.0.11750901/ledger?limit=10",
      expect.anything(),
    );
  });
});
