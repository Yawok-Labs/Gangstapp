# ADR 0007 — Agent ledger built from on-chain data

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

The Hedera track asks for a ledger of the agent's income and costs, with transactions anyone can check on HashScan, and income from other teams (CLAUDE.md §2.1). The gateway already produces evidence: x402 settlements, NFT deliveries and refunds. All of it lands on the agent's own account (`0.0.11750901`). CLAUDE.md §5 and §7 make Go the authority on the ledger, with Postgres for projections and Hedera as the source of truth.

## Decision

- **Source of truth:** the transactions of the agent's account, read from the Mirror Node.
  - The Go API syncs every 30 s, plus once at start-up, from a stored cursor.
  - Each transaction becomes at most two entries: the HBAR that moved (`flow`) and the fee the agent paid (`fee`).
  - Nothing is typed in by hand, and every entry links to HashScan.
- **Deterministic rules** (`internal/ledger/classify.go`):
  - **Revenue:** only x402 settlements the agent received, recognised because the facilitator paid the fee. Revenue from `LEDGER_TEAM_ACCOUNTS` is kept but marked **not eligible**: the track counts other teams only.
  - **Funding:** any other inflow (team, faucet, unknown). It is capital, never revenue.
  - **Refund:** an outflow with the gateway's `Gangstapp refund` memo.
  - **Expense:** fees (`fee_setup` for token creation and minting, `fee_delivery`, `fee_operations`), paid x402 inputs (`x402_input`) and other transfers out.
  - **Withdrawal:** HBAR sent to a team account.
- **Storage (Postgres):**
  - `ledger_entries` is unique per (network, agent, consensus time, leg), so replays are no-ops.
  - `ledger_sync` holds the cursor; entries and cursor are written in one transaction.
  - Order and pagination use exact nanoseconds, because `timestamptz` keeps only microseconds.
  - Migrations are embedded SQL files, applied at start-up under an advisory lock.
- **Public read API:**
  - `GET /api/v1/agents/{account}/ledger` returns entries, newest first, paginated with a cursor.
  - `GET /api/v1/agents/{account}/ledger/summary` returns profit and loss, and `ledgerBalance`.
  - Only configured agents are served. Amounts are exact decimal strings.
- **Reconciliation:** `ledgerBalance` = funding + revenue − refunds − expenses − withdrawals. It must equal the on-chain balance. Verified on 2026-12-06: 37.23897772 ℏ on both sides.

## Alternatives considered

- **Feed the ledger from gateway receipts only.** Faster to build, but it misses everything the gateway doesn't see (setup fees, funding, failed transactions), and the ledger would trust a single service. Receipts can be added later to label _what_ was sold (card serial, report) without changing the amounts.
- **Write entries from the gateway into Postgres directly.** It would bypass Go, which CLAUDE.md §7 makes the authority on the ledger.

## Consequences

- Product labels are not attached yet. A sale shows as an x402 payment, not as "card #22", until gateway receipts are linked (backlog).
- Off-chain costs paid by the team, such as hosting, are not included. The summary says so.
- HBAR only: HTS token amounts are not summed.
- The rules depend on knowing the facilitator's fee-payer accounts (`X402_FACILITATOR_ACCOUNTS`). If the facilitator rotates its fee payer, x402 revenue would show as funding until the variable is updated. That error is visible and conservative: revenue is never overstated.
