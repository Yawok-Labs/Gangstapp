# ADR 0005 — Agent Card sales live in the x402 gateway (temporary)

- **Status:** Accepted (temporary, until Go owns orders)
- **Date:** 2026-12-05

## Context

The team wants other hackathon teams' agents to buy Agent Card NFTs over x402 today (docs/backlog.md). ADR 0003 keeps the gateway narrow: business logic, orders and the ledger belong to Go. But Go has no database or Hedera SDK wiring yet, and a sale needs four things in the payment flow itself:

- check the card and the buyer **before** settlement, so nobody is charged for a card they can't get;
- link the order to the verified payment;
- transfer the NFT after settlement;
- refund if delivery fails.

The x402 hooks that make this possible exist only in the TypeScript SDK.

## Decision

- **Sales run in the gateway for now** (`services/x402-gateway/src/sales/`), behind interfaces (`CollectionReader`, `OrderStore`, `AgentTreasury`, `PaymentConfirmer`), so Go can take them over without changing the HTTP contract.
- **Hedera is the source of truth for availability.** A card is available while the agent's account holds it on the Mirror Node and no paid order has reserved it. Before reserving, the gateway reads the Mirror Node again, so a stale cache can't sell a card twice.
- **The checks run before payment.**
  - An unpaid request for an unknown or sold card gets 404 or 409 instead of a 402.
  - After the facilitator verifies a payment, the `afterVerify` hook reserves the card. If the card was taken or the buyer can't receive it, the hook aborts and the payment is never settled.
- **Buyers must already be associated with the token.** With automatic association, Hedera charges the association fee to the sender, here the agent: we measured 1.113 ℏ against a 1 ℏ price (≈ $0.05 at 0.0458 USD/ℏ). With an associated buyer, delivery costs ≈ 0.02 ℏ. Team decision, 2026-12-05.
- **Payment and delivery are separate transactions, so the sale isn't atomic.**
  - Order states: `awaiting_payment → paid → delivered`, or `refunded`, `delivery_failed`, `payment_unconfirmed` or `cancelled`.
  - Before transferring the card, the gateway checks the payment on the Mirror Node (exact amount from buyer to agent). It never refunds a payment it couldn't see on-chain.
  - Delivery is retried 4 times, then the price is refunded.
- **The agent key is a hosting secret, loaded only in `main.ts`.**
  - At startup the gateway checks on the Mirror Node that the key controls `AGENT_ACCOUNT_ID`.
  - The key is held only by the treasury. It never goes into config objects or logs.
- **Orders** are in memory, with an optional append-only JSONL file (`X402_ORDERS_FILE`) so paid orders survive a restart and their delivery resumes.

The paid account health report (docs/services/account-health-report.md) follows the same temporary exception: `services/x402-gateway/src/reports/`.

## Consequences

- This breaks the "narrow gateway" rule from ADR 0003 on purpose, as a temporary exception. Moving orders and the ledger to Go plus Postgres is in the backlog.
- A single instance only: reservations are in process. Running two replicas could reserve the same card twice. Deploy one instance.
- Buyers take one extra step (association, paid by them). The free eligibility endpoint and the error message explain it.
- Card sales to the team's own accounts prove the flow, but aren't revenue for the track (CLAUDE.md §2.1).
