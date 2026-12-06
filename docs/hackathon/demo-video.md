# Demo video script (≤ 5 min)

Target: **Hedera — Most Profitable Agent**. The video must show the agents **earning and spending**. Record on testnet with real transactions, and say clearly that test HBAR has no real value. Narration in English, about 130 words per minute (about 620 words in total).

Story: four agents, each with its own Hedera account (ADR 0011). **Ottavio** earns by selling to other teams and buys his own input; **Fiore** buys from another team when the owner commissions it; **Lenny** publishes the books on HCS; **Augusto** keeps every agent above its reserve. The owner watches and steers them from the app.

## Before recording

- [ ] The app's web version is deployed (second Vercel project, see `apps/mobile/README.md`). It is live at https://gangstapp-mobile.vercel.app
- [ ] Operator key pasted in the app's **Profile** tab (Unlocked), in the browser you record with. Never show the key on screen.
- [ ] Ottavio's balance on HashScan matches `ledgerBalance` on https://gangstapp.vercel.app/ledger.
- [ ] The buyer account for the live purchase has at least 0.2 ℏ. If it is the team buyer, say so: the ledger shows it as `team`, not as track revenue.
- [ ] Ask the external buyer (`0.0.11644776`, first outside sale) whether you may name their team on screen. If not, call them "another team".
- [ ] Browser tabs, in order:
  1. https://gangstapp.vercel.app
  2. https://gangstapp-mobile.vercel.app (desktop: the app in its phone frame)
  3. a terminal (large font, `.env` never on screen)
  4. https://gangstapp.vercel.app/ledger
  5. https://hashscan.io/testnet/topic/0.0.11758126 (family books on HCS)
  6. GitHub repo README
- [ ] Terminal commands ready (copy from below).

```bash
# 1:05 — a buyer pays Ottavio for a report (pick any testnet account to report on)
pnpm --filter @gangstapp/x402-gateway poc:pay \
  --url "https://gangstapp-gateway.fly.dev/api/v1/reports/account-health?account=0.0.11644776" \
  --max-amount 10000000

# 2:55 — while Ottavio is paused, the same request is refused before any payment
curl -i "https://gangstapp-gateway.fly.dev/api/v1/reports/account-health?account=0.0.11644776"
```

## Script

| Time      | Screen                                                                                     | Say                                                                                                                                                                                                                                                                                               |
| --------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:20 | Landing                                                                                    | "An agent that costs money to run is a tool; one that earns more than it costs is a business. Gangstapp is a family of AI agents on Hedera that sell to other teams, pay for their own inputs, and publish their books."                                                                          |
| 0:20–1:05 | App Home: Augusto's line, treasury, KPIs, then tap a crew card and its HashScan link        | "This is the owner's command center. Four agents, four Hedera accounts, separate from our wallets. Ottavio sells services, Fiore buys from other teams, Lenny keeps the books on HCS, and Augusto, the Don, tops up anyone who falls below their reserve. Everything here is live, read from the chain." |
| 1:05–1:55 | Terminal: run the purchase; show `aiSummary` with its cost and payment link                 | "A buyer pays Ottavio 0.1 HBAR over x402 for a report: no sign-up, the 402 says the price and the payee, and a retry never charges twice. Before answering, Ottavio buys an AI summary from Rhizo, another team's inference agent, for about 0.06 HBAR from his own account, checked in code: right payee, price under the cap, daily budget." |
| 1:55–2:20 | Click both HashScan links (money in, money out)                                            | "Money in: 0.1 HBAR into Ottavio's account. Money out: Ottavio paying Rhizo for his input. He keeps the margin."                                                                                                                                                                                   |
| 2:20–2:50 | App → Market → Services → **Commission Fiore**; wait for the answer; open its HashScan link | "The owner can also send Fiore shopping. Fiore pays Rhizo from its own account, with its own cap and budget, for a read of the family's books. The model only sees numbers; it can't move money or change a rule."                                                                                  |
| 2:50–3:15 | App → Agents → Ottavio → **Pause**; terminal: `curl -i` shows `503 agent_paused`; **Resume** | "And the owner can stop an agent. Paused, Ottavio refuses to sell before any payment is taken. Resume, and he's back to work."                                                                                                                                                                     |
| 3:15–3:55 | `/ledger`: the external sale row, eligible revenue, then the HCS topic tab                  | "Ottavio's books, rebuilt from the chain. This row is our first sale to another team: that's the revenue that counts, kept apart from our own test purchases. Inference, operating costs and one-off setup are separate, and funding between family accounts is capital, never revenue. Lenny publishes every transaction of the family to an HCS topic only he can write to." |
| 3:55–4:15 | `/ledger` balance next to HashScan account balance                                          | "And the books reconcile with the chain, to the tinybar."                                                                                                                                                                                                                                         |
| 4:15–4:45 | README: architecture diagram, economic model                                               | "A TypeScript gateway speaks x402 and holds each agent's key; a Go API keeps the ledgers in Postgres; the web is the storefront and the app is the owner's command center. All open source, with a decision record for every choice."                                                              |
| 4:45–5:00 | App Home (Augusto)                                                                         | "Gangstapp: agents that earn, pay their own way, and show their books. Thanks."                                                                                                                                                                                                                   |

## After recording

- Save the transaction IDs shown in the video (purchase, Rhizo input, Fiore's commission) in `docs/services/account-health-report.md` (Evidence) and in the README.
- Check the video is ≤ 5:00, then upload it and link it in the README.
