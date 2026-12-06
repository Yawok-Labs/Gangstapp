# ADR 0011 — A family of four agents, each with its own account and job

- **Status:** accepted (2026-12-06)
- **Context:** ADR 0010 (mobile command center), ADR 0008 (agent buys inference), ADR 0009 (ledger on HCS)

## Context

Until now one agent (Ottavio, `0.0.11750901`) did everything: sold reports and cards, bought inference, and published its books on HCS. The mobile wireframes show a family of four agents that the owner manages from the app. The team decided (2026-12-06):

- each agent gets its **own Hedera testnet account** and a **real job done by code**, not a flavour role;
- owner actions that spend money or stop work need an **operator key**; viewing needs no login (HashPack sign-in stays "coming soon", PoC A);
- "commission" means **Fiore buys from another team** (Rhizo) an AI read of the family's books.

## Decision

| Agent   | Character       | Account        | Job (code)                                                               |
| ------- | --------------- | -------------- | ------------------------------------------------------------------------ |
| Augusto | The Don         | `0.0.11758069` | `family/treasury.ts`: tops up any agent below its minimum                |
| Ottavio | The Consigliere | `0.0.11750901` | sells reports and cards over x402; buys a summary from Rhizo per report  |
| Lenny   | The Accountant  | `0.0.11758071` | `hcs/ledgerPublisher.ts`: publishes the whole family's books to HCS      |
| Fiore   | The Broker      | `0.0.11758074` | `family/commission.ts`: buys a books review from Rhizo when commissioned |

Accounts were created with `pnpm family:create-account` and funded by the team buyer (Augusto 30 ℏ, Lenny 10 ℏ, Fiore 10 ℏ). **Funding is capital, not revenue.**

### Each agent signs with its own key

Keys are hosting secrets (`<AGENT>_PRIVATE_KEY`, Ottavio keeps `AGENT_PRIVATE_KEY`). At start the gateway checks every key against its account on Mirror Node and refuses to start on a mismatch. No agent can spend another agent's money.

### Guardrails, checked in code before money moves

- **Fiore:** pays only the configured Rhizo account, in HBAR, on testnet; max 0.08 ℏ per job, 1 ℏ per UTC day; acts only on an operator commission. The model sees only numbers read from the Go ledger API; its answer is text and cannot move money or change limits. Commissions are serialised; a repeated `Idempotency-Key` returns the earlier commission without paying again.
- **Augusto:** transfers only to family accounts; tops up below 3 ℏ back to 8 ℏ; max 20 ℏ per UTC day; never drops below its own 10 ℏ reserve; one pass at a time. Memo `Gangstapp treasury top-up for <agent>`.
- **Lenny:** max 200 messages per UTC day, 1 ℏ max fee; publishes only transactions older than 90 s so every ledger has synced them; never republishes HCS submissions.

### Ledger classification

All four accounts are in `LEDGER_TEAM_ACCOUNTS` of the Go API, so a transfer between family members is **funding/withdrawal (capital)**, never revenue, and never counts towards the track. Each agent keeps its own ledger (`LEDGER_AGENT_ACCOUNTS`); the app sums them as family books.

### Books on HCS: a new topic signed by Lenny

Lenny created topic `0.0.11758126` (submit key = Lenny's key, no admin key). Messages use schema `gangstapp.ledger/2`: one message per transaction, and each leg names its agent, since one transaction can touch several family accounts. Ottavio's topic `0.0.11757512` (schema v1) is kept as history and is no longer written to. The topic itself is still the cursor (ADR 0009).

### Owner actions

| Route                                         | Auth         | Effect                                                |
| --------------------------------------------- | ------------ | ----------------------------------------------------- |
| `GET /api/v1/family`                          | public       | agents, accounts, live status                         |
| `POST /api/v1/family/agents/{id}/pause`       | operator key | the agent's job stops before any money moves          |
| `POST /api/v1/family/agents/{id}/resume`      | operator key | back to work                                          |
| `POST /api/v1/family/commissions`             | operator key | Fiore buys a books review (Idempotency-Key supported) |
| `GET /api/v1/family/commissions`, `/treasury` | public       | recent commissions and top-ups, with HashScan links   |

Pausing Ottavio makes its paid routes answer `503 agent_paused` **before** any 402 or payment. The operator key is sent as `Authorization: Bearer`; the gateway stores only its SHA-256 (`OPERATOR_KEY_SHA256`) and compares in constant time. Pauses persist in `/data/family.json`, commissions in `/data/commissions.jsonl`.

## Consequences

- The track's "earn and spend" loop now runs across several accounts, and every movement between them is visibly capital.
- The operator key is a shared secret, not a per-user login. Losing it means rotating the hash secret. It is a stopgap until wallet sign-in (PoC A).
- Business logic still lives in the gateway (exception recorded in ADR 0005); moving it to Go stays on the backlog.
- Verified live on testnet (2026-12-06, local gateway): pause → `503`, resume → `402`, wrong key → `401`, and a commission in which Fiore paid Rhizo 0.06262579 ℏ (`0.0.7162784@1796539734.817306153`, debit from `0.0.11758074`); repeating the same key returned the same commission.
