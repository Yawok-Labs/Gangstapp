import { fetchCollection, gatewayUrl, parseCollection, parseReportSample } from "./gateway.server";

const collection = {
  collection: {
    tokenId: "0.0.11750923",
    seller: "0.0.11750901",
    hashscanUrl: "https://hashscan.io/testnet/token/0.0.11750923",
  },
  price: { asset: "HBAR", tinybar: "100000000", hbar: "1" },
  supply: { total: 2, available: 1, reserved: 0, sold: 1 },
  cards: [
    { serial: 1, id: "the-don", status: "available" },
    { serial: 2, id: "the-accountant", status: "sold", owner: "0.0.42" },
  ],
};

describe("gatewayUrl", () => {
  it("accepts https and localhost origins only", () => {
    expect(gatewayUrl({ NEXT_PUBLIC_GATEWAY_URL: "https://gw.example/path" })).toBe(
      "https://gw.example",
    );
    expect(gatewayUrl({ NEXT_PUBLIC_GATEWAY_URL: "http://localhost:8402" })).toBe(
      "http://localhost:8402",
    );
    expect(gatewayUrl({ NEXT_PUBLIC_GATEWAY_URL: "http://gw.example" })).toBeUndefined();
    expect(gatewayUrl({ NEXT_PUBLIC_GATEWAY_URL: "not a url" })).toBeUndefined();
    expect(gatewayUrl({})).toBeUndefined();
  });
});

describe("parseCollection", () => {
  it("keeps the fields the pages need", () => {
    expect(parseCollection(collection)).toEqual({
      tokenId: "0.0.11750923",
      seller: "0.0.11750901",
      hashscanUrl: "https://hashscan.io/testnet/token/0.0.11750923",
      priceHbar: "1",
      supply: { total: 2, available: 1, reserved: 0, sold: 1 },
      cards: [
        { serial: 1, id: "the-don", status: "available" },
        { serial: 2, id: "the-accountant", status: "sold", owner: "0.0.42" },
      ],
    });
  });

  it("rejects malformed responses instead of showing wrong data", () => {
    expect(parseCollection(undefined)).toBeUndefined();
    expect(parseCollection({ ...collection, supply: { total: "2" } })).toBeUndefined();
    expect(
      parseCollection({ ...collection, cards: [{ serial: 1, id: "x", status: "stolen" }] }),
    ).toBeUndefined();
  });
});

describe("parseReportSample", () => {
  const amount = (hbar: string) => ({ tinybar: "0", hbar });
  const sample = {
    sample: true,
    price: { hbar: "0.1" },
    report: {
      account: "0.0.11750901",
      generatedAt: "2026-12-05T20:00:00.000Z",
      balance: { hbar: "36" },
      hbar: {
        received: amount("101"),
        sent: amount("0"),
        feesPaid: amount("65"),
        net: amount("36"),
      },
      activity: { transactions: 19 },
      signals: [{ level: "warn", code: "failed_transactions", message: "2 failed" }],
    },
  };

  it("extracts the summary and signals", () => {
    expect(parseReportSample(sample)).toMatchObject({
      priceHbar: "0.1",
      account: "0.0.11750901",
      receivedHbar: "101",
      feesHbar: "65",
      transactions: 19,
      signals: [{ code: "failed_transactions" }],
    });
  });

  it("rejects a sample without price or totals", () => {
    expect(parseReportSample({ ...sample, price: undefined })).toBeUndefined();
    expect(parseReportSample({ report: { account: "0.0.1" } })).toBeUndefined();
  });
});

describe("fetchCollection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns undefined when the gateway is not configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_URL", "");
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect(await fetchCollection()).toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns undefined when the gateway is down or answers an error", async () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_URL", "https://gw.example");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNREFUSED")));
    expect(await fetchCollection()).toBeUndefined();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 503 })));
    expect(await fetchCollection()).toBeUndefined();
  });

  it("returns the parsed collection when the gateway answers", async () => {
    vi.stubEnv("NEXT_PUBLIC_GATEWAY_URL", "https://gw.example");
    const fetchSpy = vi.fn().mockResolvedValue(Response.json(collection));
    vi.stubGlobal("fetch", fetchSpy);
    expect((await fetchCollection())?.supply.available).toBe(1);
    expect(fetchSpy).toHaveBeenCalledWith(
      "https://gw.example/api/v1/nft/collection",
      expect.anything(),
    );
  });
});
