import { describe, expect, it } from "vitest";

import { type AccountData, buildAccountReport, hbarString } from "./accountHealth.js";

const ACCOUNT = "0.0.50000";

/** Newest first. Fees go to node 0.0.3 and system account 0.0.98. */
const data: AccountData = {
  info: {
    account: ACCOUNT,
    balance: { balance: 50_000_000, tokens: [{ token_id: "0.0.7", balance: 1 }] },
  },
  truncated: false,
  transactions: [
    {
      // Failed transaction paid by the account: only the fee moves.
      transaction_id: "0.0.50000-1700345600-000000003",
      consensus_timestamp: "1700345600.000000003",
      name: "CRYPTOTRANSFER",
      result: "INSUFFICIENT_PAYER_BALANCE",
      charged_tx_fee: 1_000,
      transfers: [
        { account: ACCOUNT, amount: -1_000 },
        { account: "0.0.98", amount: 1_000 },
      ],
    },
    {
      // The account pays 0.05 ℏ for an input; its line includes the fee.
      transaction_id: "0.0.50000-1700086400-000000002",
      consensus_timestamp: "1700086400.000000002",
      name: "CRYPTOTRANSFER",
      result: "SUCCESS",
      charged_tx_fee: 2_000,
      transfers: [
        { account: ACCOUNT, amount: -5_002_000 },
        { account: "0.0.70100", amount: 5_000_000 },
        { account: "0.0.3", amount: 200 },
        { account: "0.0.98", amount: 1_800 },
      ],
      nft_transfers: [{ sender_account_id: ACCOUNT, receiver_account_id: "0.0.70100" }],
    },
    {
      // x402 payment received: the facilitator 0.0.9000 pays the fee.
      transaction_id: "0.0.9000-1700000000-000000001",
      consensus_timestamp: "1700000000.000000001",
      name: "CRYPTOTRANSFER",
      result: "SUCCESS",
      charged_tx_fee: 1_000,
      transfers: [
        { account: "0.0.9000", amount: -1_000 },
        { account: "0.0.3", amount: 100 },
        { account: "0.0.98", amount: 900 },
        { account: "0.0.70000", amount: -10_000_000 },
        { account: ACCOUNT, amount: 10_000_000 },
      ],
    },
  ],
};

describe("buildAccountReport", () => {
  const report = buildAccountReport(data, {
    network: "hedera:testnet",
    mirrorNodeUrl: "https://mirror.test",
    now: new Date("2026-12-05T00:00:00Z"),
  });

  it("separates received, sent and fees paid, in exact tinybar", () => {
    expect(report.hbar).toEqual({
      received: { tinybar: "10000000", hbar: "0.1" },
      sent: { tinybar: "5000000", hbar: "0.05" },
      feesPaid: { tinybar: "3000", hbar: "0.00003" },
      net: { tinybar: "4997000", hbar: "0.04997" },
    });
  });

  it("attributes counterparties, ignoring system accounts and fee payers", () => {
    expect(report.counterparties.topPayers).toEqual([
      { account: "0.0.70000", tinybar: "10000000", transactions: 1 },
    ]);
    expect(report.counterparties.topPayees).toEqual([
      { account: "0.0.70100", tinybar: "5000000", transactions: 1 },
    ]);
  });

  it("summarises activity, runway and warnings", () => {
    expect(report.activity).toMatchObject({
      transactions: 3,
      failed: 1,
      byType: { CRYPTOTRANSFER: 3 },
      nftsSent: 1,
      nftsReceived: 0,
      runwayDays: 40,
    });
    expect(report.balance).toMatchObject({ tinybar: "50000000", tokenTypesHeld: 1 });
    expect(report.signals.map((s) => s.code)).toEqual(["failed_transactions"]);
    expect(report.source).toMatchObject({
      transactionsAnalysed: 3,
      truncated: false,
      from: "2023-11-14T22:13:20.000Z",
    });
  });

  it("warns when an account only spends", () => {
    const spending = buildAccountReport(
      { ...data, transactions: data.transactions.slice(0, 2) },
      { network: "hedera:testnet", mirrorNodeUrl: "https://mirror.test" },
    );
    expect(spending.signals.map((s) => s.code)).toEqual(
      expect.arrayContaining(["no_income", "fees_exceed_income", "net_outflow"]),
    );
  });

  it("does not estimate a runway from less than 3 days of activity", () => {
    const short = buildAccountReport(
      { ...data, transactions: data.transactions.slice(1, 2) },
      { network: "hedera:testnet", mirrorNodeUrl: "https://mirror.test" },
    );
    expect(short.activity.runwayDays).toBeNull();
    expect(short.signals.map((s) => s.code)).toContain("runway_unknown");
  });

  it("formats HBAR without floats", () => {
    expect(hbarString(123_456_789n)).toBe("1.23456789");
    expect(hbarString(-100_000_000n)).toBe("-1");
    expect(hbarString(0n)).toBe("0");
  });
});
