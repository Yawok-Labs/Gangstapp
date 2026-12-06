# Account health report (paid service, testnet)

The Gangstapp agent sells an **on-chain economic report for any Hedera testnet account**. It's useful for other teams' agents, for example to check their own agent's income, costs and runway for the "Most Profitable Agent" track.

The report uses only public Mirror Node data: no licensed data and no inference. That makes it cheap to produce, and anyone can check every number.

| Method | Path                                           | Price            | Notes                                                             |
| ------ | ---------------------------------------------- | ---------------- | ----------------------------------------------------------------- |
| GET    | `/api/v1/reports/account-health/sample`        | free             | The report of the agent's own account `0.0.11750901`.             |
| GET    | `/api/v1/reports/account-health?account=0.0.x` | **0.1 ℏ** (x402) | Paid to the agent's own account. Up to the last 300 transactions. |

The account is validated **before** the 402: an invalid id gets 400, an unknown account 404. Retries are safe: send an `Idempotency-Key` header or the x402 `payment-identifier` extension (declared in the 402), and a retry by the same payer gets the stored report without a second charge, even after a gateway restart. If the report can't be built after payment is verified (for example, the Mirror Node is down), the gateway answers 503 and the payment is **not settled**.

## What it contains

- **AI summary (paid reports only):** `aiSummary` holds three plain-language sentences written by a model. The agent buys them from Rhizo (another team) over x402 and pays from its own account. The cost and the HashScan link of that payment are included. If the summary can't be produced, `aiSummary.status` is `unavailable` and the rest of the report is unchanged. See [ADR 0008](../decisions/0008-agent-buys-inference.md).
- **Balance** in exact tinybar, and the number of token types held.
- **HBAR received, sent and fees paid**, kept separate. A fee is counted only when the account paid it; x402 facilitators usually pay the fee of the payment transaction.
- **Net**, transaction types, failed transactions, NFTs in and out (mints included).
- **Top payers and payees.** For each transfer, the counterparty is the largest non-system account moving HBAR the other way. Accounts up to `0.0.1000` (nodes, fee accounts) are ignored.
- **Daily burn and runway.** No runway is given when the activity spans less than 3 days, because one-off setup costs would distort it.
- **Signals:** `no_income`, `fees_exceed_income`, `net_outflow`, `short_runway`, `runway_unknown`, `failed_transactions`.
- **Caveats.** The chain can't tell revenue from funding, so the report never labels anything as revenue.

## Evidence (testnet, 2026-12-05)

The team's buyer account `0.0.10486953` bought its own report: payment [`0.0.9185802-1796502466-846723957`](https://hashscan.io/testnet/transaction/0.0.9185802-1796502466-846723957). Payment and report were both checked on the Mirror Node. Like the first card sale, this proves the flow; it **isn't track revenue**.

Production, with the AI summary (2026-12-06): the team's buyer paid 0.1 ℏ ([`0.0.9185802@1796532749.632761756`](https://hashscan.io/testnet/transaction/0.0.9185802-1796532749-632761756)), and the agent paid 0.06123675 ℏ to Rhizo for the summary ([`0.0.7162784@1796532753.207891154`](https://hashscan.io/testnet/transaction/0.0.7162784@1796532753.207891154)). This proves the earn-and-spend loop; the revenue is the team's own, so it isn't track revenue.

Cost of producing a report:

- Mirror Node reads are free.
- The agent pays no network fee for the buyer's payment (the facilitator pays it).
- The AI summary costs about 0.0612 ℏ (Rhizo, $0.003), paid by the agent, which leaves about 0.039 ℏ of margin per report. Hosting costs are paid by the team and aren't yet attributed to the agent (docs/backlog.md).
