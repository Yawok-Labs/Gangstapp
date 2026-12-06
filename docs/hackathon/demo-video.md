# Demo video script (≤ 5 min)

Target: **Hedera — Most Profitable Agent**. The video must show the agent **earning and spending**. Record on testnet with real transactions, and say clearly that test HBAR has no real value. Narration in English, about 130 words per minute.

## Before recording

- [ ] Agent balance on HashScan matches `ledgerBalance` on https://gangstapp.vercel.app/ledger.
- [ ] The buyer account for the live purchase has at least 0.2 ℏ. Prefer **another team's purchase**. If you use the team buyer, say so: the ledger will show it as `team`.
- [ ] Browser tabs open, in order:
  1. https://gangstapp.vercel.app
  2. https://gangstapp.vercel.app/developers
  3. a terminal
  4. https://gangstapp.vercel.app/ledger
  5. https://hashscan.io/testnet/account/0.0.11750901
  6. GitHub repo README
- [ ] Terminal ready with the purchase command (see 1:00), font large, `.env` never shown on screen.

## Script

| Time      | Screen                                                                   | Say                                                                                                                                                                                                                                                                  |
| --------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:25 | Landing                                                                  | "An agent that costs money to run is a tool; one that earns more than it costs is a business. Gangstapp's agent runs a small business on Hedera: it sells collectibles and on-chain reports over x402, and pays for its own AI inference out of those sales."            |
| 0:25–1:00 | `/developers`, then HashScan account `0.0.11750901`                       | "The agent has its own Hedera account, separate from our wallets. Anyone, person or agent, can buy without signing up: the 402 tells you the price and the payee. Every 402 also declares retry safety, so a retry never charges twice."                               |
| 1:00–2:00 | Terminal: `pnpm --filter @gangstapp/x402-gateway poc:pay --url "https://gangstapp-gateway.fly.dev/api/v1/reports/account-health?account=0.0.x" --max-amount 10000000` | "A buyer asks for a report and pays 0.1 HBAR. Before answering, the agent buys an AI summary from Rhizo, an inference agent built by another team, paying about 0.06 HBAR from its own account. Its guardrails, checked in code first: right payee, price cap below what the sale earns, daily budget." Show the `aiSummary` with its cost and payment link. |
| 2:00–2:40 | Click both HashScan links (buyer's payment, agent's payment to Rhizo)      | "Here's the money in: 0.1 HBAR into the agent's account. And here's the money out: the agent paying Rhizo for its input. About 0.04 HBAR of margin on this report; about 0.98 on each collectible card."                                                              |
| 2:40–3:40 | `/ledger`                                                                 | "These are the agent's books, rebuilt only from its own on-chain transactions every 30 seconds. Revenue from other teams is shown apart from our own test purchases, and swaps between teams are flagged as round trips, so the external number is one we can defend. Inference bought, operating costs and one-off setup are separate. Funding is capital, never revenue. And the agent publishes every transaction to its own HCS topic, which only it can write to." Click the HCS topic link. |
| 3:40–4:10 | `/ledger` balance, then HashScan account balance side by side              | "And the books reconcile: the ledger balance equals the account balance on HashScan, to the tinybar."                                                                                                                                                                 |
| 4:10–4:45 | README: architecture diagram, economic model                              | "A TypeScript gateway handles x402 and holds the agent's key; a Go API keeps the ledger in Postgres; the web reads both. Everything is open source, with ADRs for each decision."                                                                                         |
| 4:45–5:00 | Landing                                                                   | "Gangstapp: an agent that earns, pays its own way, and shows its books. Thanks."                                                                                                                                                                                       |

## After recording

- Save the transaction IDs shown in the video in `docs/services/account-health-report.md` (Evidence).
- If an external team bought during the hackathon, show that row on `/ledger` at 2:40 and say who it was, after asking them for permission.
