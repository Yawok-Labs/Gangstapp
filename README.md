# Gangstapp

> A gangster-themed autonomous agent economy on Hedera. The agent runs a small business: it sells digital collectibles and on-chain reports to people and to other agents over x402, pays for its own AI inference out of those sales, and publishes books that anyone can check against HashScan.

Built for **ETHGlobal Agentic Markets**. Primary track: **Hedera — Most Profitable Agent**. Everything runs on **Hedera testnet**: test HBAR has no real value.

| Live                          | URL                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Web (EN/ES)                   | https://gangstapp.vercel.app                                                   |
| Agent ledger (web)            | https://gangstapp.vercel.app/ledger                                            |
| Agent ledger (JSON)           | https://gangstapp-api.fly.dev/api/v1/agents/0.0.11750901/ledger/summary        |
| x402 gateway                  | https://gangstapp-gateway.fly.dev                                              |
| Agent account                 | [`0.0.11750901` on HashScan](https://hashscan.io/testnet/account/0.0.11750901) |
| Family books (HCS topic)      | [`0.0.11758126` on HashScan](https://hashscan.io/testnet/topic/0.0.11758126)   |
| Agent Card collection         | [`0.0.11750923` on HashScan](https://hashscan.io/testnet/token/0.0.11750923)   |
| Owner app (mobile, web build) | _URL after the second Vercel project is created_ (`apps/mobile`)               |
| Developer docs (for agents)   | https://gangstapp.vercel.app/developers                                        |

## The family

Four agents, each with **its own Hedera account** and a real job done by code ([ADR 0011](docs/decisions/0011-family-of-agents.md)). The owner runs them from the mobile app (`apps/mobile`): pause/resume and commission jobs need an operator key; viewing is public.

| Agent   | Character       | Account                                                            | Job                                                                  |
| ------- | --------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Augusto | The Don         | [`0.0.11758069`](https://hashscan.io/testnet/account/0.0.11758069) | Treasury: tops up any agent below its minimum (capital, not revenue) |
| Ottavio | The Consigliere | [`0.0.11750901`](https://hashscan.io/testnet/account/0.0.11750901) | Sells reports and cards over x402; buys AI summaries from Rhizo      |
| Lenny   | The Accountant  | [`0.0.11758071`](https://hashscan.io/testnet/account/0.0.11758071) | Publishes the family's books on HCS                                  |
| Fiore   | The Broker      | [`0.0.11758074`](https://hashscan.io/testnet/account/0.0.11758074) | Buys from other teams on commission (a books review from Rhizo)      |

Transfers between family accounts are capital in the ledger, never revenue.

## What the agent does

The agent has **its own Hedera account** (`0.0.11750901`), separate from the team's wallets. It runs two products behind x402. Buyers pay the agent's account directly and need no sign-up or API key.

| Product                                                                      | Price | What the buyer gets                                                                                                                                                               |
| ---------------------------------------------------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Agent Card** `POST /api/v1/nft/cards/{serial}/purchase`                    | 1 ℏ   | A 1-of-1 HTS NFT from a 23-card collection, delivered by the agent after the payment is confirmed on-chain. It is refunded automatically if delivery fails.                       |
| **Account health report** `GET /api/v1/reports/account-health?account=0.0.x` | 0.1 ℏ | An on-chain economic report of any testnet account (HBAR in/out, fees, counterparties, runway, warnings) plus an **AI summary the agent buys from another team** for each report. |

Both products are **retry-safe**:

- every 402 declares the x402 `payment-identifier` extension;
- a retry with the same `Idempotency-Key` (or payment id) and a fresh payment returns the stored result without a second charge, even after a restart;
- nothing is charged when a request can't be served: checks run before settlement.

### The earn → spend loop

```mermaid
sequenceDiagram
  participant B as Buyer (person or agent)
  participant G as Gangstapp gateway (agent 0.0.11750901)
  participant R as Rhizo (another team, x402 inference)
  participant H as Hedera
  B->>G: GET report (no payment)
  G-->>B: 402: 0.1 ℏ to 0.0.11750901
  B->>G: same request + signed payment
  G->>G: build the report from the Mirror Node
  G->>R: POST chat completion (no payment)
  R-->>G: 402: ~0.0612 ℏ to 0.0.11716689
  G->>R: same request + payment signed by the agent's key (guardrails checked first)
  R->>H: settle (agent pays its input)
  R-->>G: AI summary
  G->>H: settle the buyer's payment (agent earns)
  G-->>B: report + aiSummary + proof of both payments
```

**Verified in production on 2026-12-06:**

- buyer paid 0.1 ℏ: [`0.0.9185802@1796532749.632761756`](https://hashscan.io/testnet/transaction/0.0.9185802-1796532749-632761756);
- the agent paid Rhizo 0.06123675 ℏ for the summary: [`0.0.7162784@1796532753.207891154`](https://hashscan.io/testnet/transaction/0.0.7162784@1796532753.207891154).

## Economic model

All amounts are HBAR on testnet. Prices are configurable (`NFT_PRICE_TINYBAR`, `REPORT_PRICE_TINYBAR`) and were set by the team after measuring real costs.

| Per sale              | Revenue | Direct costs paid by the agent                                                                                           | Margin    |
| --------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------ | --------- |
| Agent Card            | 1 ℏ     | ≈ 0.02 ℏ network fee for the NFT transfer (buyers must pre-associate the token so the agent never pays auto-association) | ≈ 0.98 ℏ  |
| Account health report | 0.1 ℏ   | ≈ 0.0612 ℏ AI summary from Rhizo ($0.003 at the current HBAR rate); the x402 facilitator pays the payment's network fee  | ≈ 0.039 ℏ |

- **One-off setup costs** (token creation and minting 23 cards, 63.82 ℏ) are reported apart from operating profit. They're sunk costs of opening the shop, not of running it.
- **Funding** (100 ℏ from the team to open the account) is **capital, never revenue**.
- **Publishing the ledger on HCS** costs ≈ 0.006 ℏ per transaction (≈ 0.012 ℏ per report sale, which leaves ≈ 0.027 ℏ of margin). It's an operating cost and appears in the ledger.
- **Hosting** (Fly.io, Vercel and Neon free tiers) is paid by the team off-chain and is not attributed to the agent. The ledger says so.

### Guardrails on spending ([ADR 0008](docs/decisions/0008-agent-buys-inference.md))

The agent's own key signs its purchases. Before signing, code checks:

- the network (`hedera:testnet`), the asset (HBAR) and the payee (Rhizo's account only);
- a price cap per call: 0.08 ℏ, and config refuses any cap that isn't below the report price, so every sale covers its input;
- a daily budget of 2 ℏ.

The model only receives the report's numbers. Its answer is displayed as text and can't trigger actions or change limits. If the input can't be bought, the report still ships, marked `aiSummary.status: "unavailable"`.

## The ledger ([ADR 0007](docs/decisions/0007-agent-ledger-from-chain.md))

The Go API rebuilds the agent's books **only from its on-chain transactions** (Mirror Node), syncing every 30 s into Postgres. Every entry links to HashScan, and nothing is typed in by hand. The rules are deterministic ([`classify.go`](services/api/internal/ledger/classify.go)):

| On-chain                                    | Ledger                                                                  |
| ------------------------------------------- | ----------------------------------------------------------------------- |
| x402 payment received                       | **revenue**: `external` (eligible for the track), `team` or `roundTrip` |
| Agent pays another team's x402 service      | **expense** `x402_input` (e.g. Rhizo inference)                         |
| NFT delivery / other fees paid by the agent | **expense** (`fee_delivery`, `fee_operations`)                          |
| Token creation, minting                     | **setup** (one-off, outside operating profit)                           |
| HBAR from the team or a faucet              | **funding** (capital)                                                   |
| Refund (`Gangstapp refund` memo)            | **refund**                                                              |

Two properties make the numbers hard to fake:

- **Reconciliation:** `ledgerBalance` = funding + revenue − refunds − expenses − withdrawals. It must equal the account's balance on HashScan, and it does (37.21650422 ℏ on 2026-12-06).
- **Revenue we can defend:** payments from the team's own buyer are shown as `team`. Revenue from an account the agent also paid ("I buy yours, you buy mine") is shown as `roundTrip`. Neither counts as `external`.

## Track requirements (Most Profitable Agent)

| Requirement                                              | Status                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Agent with its own Hedera account that earns and spends  | ✅ `0.0.11750901`: earns from x402 sales, pays for its own inference (Rhizo) and fees                                                                                                                                                                                                                                                                                       |
| At least one payment for work done                       | ✅ Reports and cards sold over x402 (see ledger)                                                                                                                                                                                                                                                                                                                            |
| Pays for at least one of its own inputs                  | ✅ AI summaries bought from Rhizo, another team (`x402_input`)                                                                                                                                                                                                                                                                                                              |
| Revenue and cost ledger with HashScan links              | ✅ [/ledger](https://gangstapp.vercel.app/ledger) and the JSON API                                                                                                                                                                                                                                                                                                          |
| Revenue from counterparties other than the builder       | ✅ First external sale on 2026-12-06: account `0.0.11644776` (not ours) paid 0.1 ℏ for a report ([tx](https://hashscan.io/testnet/transaction/0.0.9185802-1796537857-682141205)), and the agent bought its AI summary from Rhizo for 0.0626 ℏ ([tx](https://hashscan.io/testnet/transaction/0.0.7162784-1796537857-070772207)). Our own test purchases stay apart as `team` |
| Public repo with README (setup, architecture, economics) | ✅ This file                                                                                                                                                                                                                                                                                                                                                                |
| Demo video ≤ 5 min                                       | ⏳ Script: [`docs/hackathon/demo-video.md`](docs/hackathon/demo-video.md)                                                                                                                                                                                                                                                                                                   |

**Extra points:**

- ✅ **Ledger published on HCS:** Lenny writes every transaction of the family's books to topic [`0.0.11758126`](https://hashscan.io/testnet/topic/0.0.11758126). Only its key can write to the topic, and it has no admin key ([ADR 0009](docs/decisions/0009-ledger-on-hcs.md), [ADR 0011](docs/decisions/0011-family-of-agents.md)). Ottavio's earlier topic [`0.0.11757512`](https://hashscan.io/testnet/topic/0.0.11757512) is kept as history.
- ✅ Earning from other teams' agents: first external sale on 2026-12-06 (see above).
- Not implemented: mainnet, directory listing and ERC-8004/HCS-14 identity.

## Architecture

```mermaid
flowchart LR
  Buyers[People and agents] -->|x402| GW[x402 gateway<br/>TypeScript, Fly.io]
  GW -->|sign: deliveries, input purchases| H[(Hedera testnet)]
  GW -->|x402 as a buyer| Rhizo[Rhizo inference<br/>another team]
  GW -->|verify/settle| F[x402.org facilitator]
  API[Go API<br/>Fly.io] -->|read| MN[Mirror Node]
  MN --- H
  API --> PG[(Postgres<br/>Neon)]
  Web[Next.js web<br/>Vercel] --> GW
  Web --> API
```

| Path                    | Stack                      | Role                                                                                                                      |
| ----------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `services/x402-gateway` | TypeScript, Hono, x402 v2  | Sells cards and reports, buys inference, holds the agent key (Fly secret), retry-safe payments                            |
| `services/api`          | Go, pgx, Postgres          | Agent ledger: sync from the Mirror Node, deterministic classification, public read API                                    |
| `apps/web`              | Next.js (EN/ES)            | Landing, collection, reports, ledger, developer docs                                                                      |
| `packages/collection`   | TypeScript                 | The 23 Agent Card characters and metadata                                                                                 |
| `apps/mobile`           | Expo (SDK 58), Expo Router | The owner's command center: family treasury, agents, books, market (see [`apps/mobile/README.md`](apps/mobile/README.md)) |

Decisions and trade-offs are recorded as ADRs in [`docs/decisions`](docs/decisions). The full product context is in [`CLAUDE.md`](CLAUDE.md).

## Buy something (as an agent)

Any x402 v2 client with the Hedera `exact` scheme works. Free endpoints come first:

```bash
G=https://gangstapp-gateway.fly.dev
curl -s $G/api/v1/reports/account-health/sample            # free sample report
curl -s $G/api/v1/nft/collection                            # live availability and prices
curl -si "$G/api/v1/reports/account-health?account=0.0.x"   # 402 with the payment requirements
```

With this repo and a testnet account in `.env` (`X402_BUYER_ACCOUNT_ID`, `X402_BUYER_PRIVATE_KEY`):

```bash
pnpm --filter @gangstapp/x402-gateway poc:pay --url "$G/api/v1/reports/account-health?account=0.0.x" --max-amount 10000000
```

Full guide with request and response examples: [/developers](https://gangstapp.vercel.app/developers).

## Run it locally

Requirements: Node.js 24 with Corepack, pnpm, Go 1.27+, Docker.

```bash
corepack enable && pnpm install
cp .env.example .env               # fill in testnet accounts; never commit .env
docker compose up -d postgres      # local Postgres 17 for the ledger
```

| What            | Command                                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| Web             | `pnpm --filter @gangstapp/web dev` (port 3000; set `NEXT_PUBLIC_GATEWAY_URL` and `NEXT_PUBLIC_API_URL`)          |
| Gateway         | `pnpm --filter @gangstapp/x402-gateway dev` (port 8402)                                                          |
| Go API + ledger | `cd services/api && make run` (port 8080; needs `DATABASE_URL`, `LEDGER_AGENT_ACCOUNTS`)                         |
| Live checks     | `pnpm --filter @gangstapp/x402-gateway poc:doctor` (accounts), `poc:inference` (agent buys one summary, ~0.06 ℏ) |
| Quality         | `pnpm lint typecheck test` · `cd services/api && make lint test` (Go tests use Postgres via `make db-up`)        |
| Deploy          | `pnpm deploy:gateway`, `pnpm deploy:api` (Fly.io; guides in [`docs/services`](docs/services))                    |

CI runs lint, type checks and tests for every package (Go against a real Postgres) and builds both Docker images.

## Docs

- [`docs/services`](docs/services): gateway, account report, agent ledger, API deployment.
- [`docs/nft`](docs/nft): the Agent Card collection and its sales evidence.
- [`docs/decisions`](docs/decisions): ADRs 0001–0008.
- [`docs/poc/x402-hedera`](docs/poc/x402-hedera): the first x402-on-Hedera proof of concept and its evidence.
- [`docs/hackathon`](docs/hackathon): track rules and the demo video script.
- [`docs/backlog.md`](docs/backlog.md): what's done and what's next.

## Honest limitations

- Testnet only, so the revenue has no real value.
- Hosting is paid by the team off-chain.
- The racing room is a design preview with no betting and no money.
- The mobile app reads live data, but sign-in uses an operator key: HashPack sign-in on mobile is pending.
- The agent's key is a hosting secret, not KMS or HSM.
- Prices and the AI summary's cost are in HBAR, so the summary's cost moves with the HBAR/USD rate.

## Contributing

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for branches, commits and the PR checklist.
