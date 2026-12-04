# ADR 0003 — x402 gateway in TypeScript

- **Status:** Accepted (PoC)
- **Date:** 2026-12-04

## Context

The Hedera track needs the agent to get paid for work and to pay for its inputs, verifiably (CLAUDE.md §2.1). x402 is the HTTP payment protocol we use. The Hedera support for x402 v2 is published in TypeScript (`@x402/hedera`), and we found no native Hedera support in the Go x402 SDK (`docs/research/x402-hedera.md`). Go owns business logic and the ledger (CLAUDE.md §7).

## Decision

- **Separate TypeScript service, `services/x402-gateway`**, using the official `@x402/core`, `@x402/hedera`, `@x402/hono` and `@x402/fetch` packages (pinned to 2.33.0). Hono on Node, config validated with zod.
- **Narrow scope:** it verifies and settles payments through an external facilitator and emits receipts. It doesn't decide prices, revenue classification or access; those move to Go.
- **Testnet only:** `HEDERA_NETWORK` must be `hedera:testnet`. At startup the gateway asks the facilitator for its supported kinds and refuses to start if `exact` on testnet is missing.
- **External facilitator:** `https://x402.org/facilitator` by default, which pays the network fees. blocky402 and launa are verified fallbacks. We don't run our own facilitator.
- **No private keys in the gateway.** It only needs the seller's account id. Buyer keys are used only by local PoC scripts from a gitignored `.env`.
- **Idempotency via x402 hooks** (`onAfterVerify`, `onBeforeSettle`, `onAfterSettle`): a repeated `Idempotency-Key` from the same verified payer returns the stored result and settlement without settling again. The store is an interface. It's in memory for the PoC; Postgres, owned by Go, later.
- **Independent on-chain check:** the PoC scripts confirm each settlement on the Mirror Node (result, recipient, asset, exact amount, payer debit) instead of trusting the facilitator's response.

## Consequences

- Two runtimes in the backend (Go plus Node) for payment traffic only. The gateway is small and replaceable if a Go Hedera x402 SDK appears.
- The in-memory idempotency store doesn't survive restarts or multiple instances. It's acceptable for the PoC, not for the demo.
- Facilitator availability is an external dependency. It's mitigated with a configurable URL and verified alternatives.
