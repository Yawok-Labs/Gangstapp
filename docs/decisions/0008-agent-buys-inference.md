# ADR 0008 — The agent buys its own inference (Rhizo, x402)

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

The Hedera track asks the agent to pay for its own inputs (inference, data, compute) out of its earnings (CLAUDE.md §2.1). The input has to come from someone else: a service run by our own team would not count. Rhizo, built by another team, sells OpenAI-compatible inference over x402 on Hedera testnet and accepts HBAR. Several agents in the hackathon already use it.

Buying inference only to tick the box would be weak. The account health report is deterministic and had no use for a model, so we gave it a real one: a short plain-language summary for non-experts.

## Decision

- Every **paid** account health report gets an `aiSummary`. The agent buys it from Rhizo over x402 v2, paying from its own account `0.0.11750901` (gateway, `src/inference/summary.ts`).
- The free sample never triggers a purchase.
- **Guardrails** are enforced in code before signing:
  - only `hedera:testnet`, HBAR, scheme `exact`, paid to Rhizo's account `0.0.11716689`;
  - at most 0.08 ℏ per call. Config refuses any value that isn't below the report price (0.1 ℏ), so every sale covers its input;
  - a daily budget of 2 ℏ (UTC). Funds are reserved before paying, so concurrent calls can't overspend.
- **What the model sees:** only the report's numbers, with no third-party text. Its answer is cleaned and shown as text, and can't change limits or trigger actions. The response marks it as AI-written and says the numbers remain the reference.
- **Failure handling:** a failed summary (provider down, budget used up, empty answer) never blocks the report. The report ships with `aiSummary.status = "unavailable"`.
- **Ledger:** the payment is settled by Blocky402, whose testnet fee payer `0.0.7162784` is now a default facilitator in the Go ledger. The purchase is therefore recorded as `expense / x402_input`, with Rhizo as counterparty.

## Evidence (testnet, 2026-12-06)

Live check (`pnpm poc:inference`):

- the agent paid **0.06123675 ℏ** ($0.003) to Rhizo: [`0.0.7162784@1796531785.010837531`](https://hashscan.io/testnet/transaction/0.0.7162784@1796531785.010837531);
- the summary came back in 3.7 s;
- the local Go ledger classified it as `x402_input`, and `ledgerBalance` matched the on-chain balance: 37.17774097 ℏ on both sides.

## Consequences

- **Unit economics of a report:** 0.1 ℏ in, about 0.0612 ℏ out for inference, about 0.039 ℏ margin. The HBAR price of inference follows Rhizo's USD price and the HBAR rate.
- **Partial-failure risk:** the summary is bought before the buyer's payment settles. If that settlement then fails, the agent has spent about 0.06 ℏ for nothing. The daily budget caps this.
- **Paid requests take longer:** a few seconds more, for the inference.
- **Budget resets on restart:** the counter lives in memory, so a restart resets it. Acceptable for a testnet demo with a small cap; it moves to Go later, with the other policies.
