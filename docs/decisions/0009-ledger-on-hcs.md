# ADR 0009 — The agent publishes its ledger on HCS

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

The Hedera track gives extra points for a "revenue and cost ledger published on HCS". Our ledger is already rebuilt from the chain by the Go API (ADR 0007) and every entry links to HashScan. HCS adds a public, ordered and timestamped record, written by the agent itself, that doesn't depend on our database or our web.

Constraints:

- The agent's key lives only in the gateway (ADR 0005, ADR 0008). We don't want a second service holding it.
- Publishing costs a fee per message, and that fee is itself a new transaction in the ledger. Publishing must not feed itself.
- Restarts, redeploys or a lost volume must not duplicate messages.

## Decision

- **Topic** `0.0.11757512`, created by the agent with `pnpm hcs:topic`:
  - submit key = agent key, so only the agent can write;
  - no admin key, so nobody (us included) can delete or change it.
- **Publisher in the gateway** (`src/hcs/ledgerPublisher.ts`). Every 60 s it reads the Go API's public entries and submits **one message per new transaction** with all its legs. The Go API stays the only place where classification rules live.
- **Message format** `gangstapp.ledger/1` (< 1 KiB, one HCS chunk):

  ```json
  {
    "schema": "gangstapp.ledger/1",
    "agent": "0.0.11750901",
    "network": "hedera:testnet",
    "tx": "0.0.9185802-1796532749-632761756",
    "ts": "1796532762.243033366",
    "at": "2026-12-06T04:52:42.243033Z",
    "legs": [
      {
        "leg": "flow",
        "kind": "revenue",
        "category": "x402_payment",
        "tinybar": "10000000",
        "counterparty": "0.0.10486953",
        "team": true
      }
    ]
  }
  ```

  Facts only: amounts in tinybar, categories, counterparties and whether they belong to the team. No secrets and no personal data.
  - `roundTrip` is left out. It's computed at read time and can change later, when the agent pays that counterparty; the API remains the reference for it.

- **The topic is the cursor.** On start, the publisher reads the newest message of the topic from the Mirror Node and continues after its `ts`. If it can't read it, it publishes nothing and retries on the next tick. Within a process it keeps the cursor in memory.
- **No feedback loop:** transactions of type `CONSENSUSSUBMITMESSAGE` (the agent's own HCS messages) are never published. Their fees still appear in the ledger as operating costs, with the memo `Gangstapp HCS ledger`.
- **Guardrails:**
  - a cap of 200 messages per UTC day (`HCS_LEDGER_DAILY_MESSAGES`);
  - a maximum fee of 1 ℏ per submission;
  - one run at a time.

## Consequences

- Anyone can follow the agent's books on HashScan (`/topic/0.0.11757512`) or the Mirror Node without trusting our API.
- **Cost:**
  - each published transaction costs the agent ≈ 0.006 ℏ in fees (measured on testnet);
  - a report sale (two transactions: the buyer's payment and the agent's payment to Rhizo) adds ≈ 0.012 ℏ of cost, which lowers its margin from ≈ 0.039 ℏ to ≈ 0.027 ℏ;
  - the topic creation was a one-off setup fee of 0.40 ℏ.
- **Backfill:** the first run published the 27 transactions recorded so far. Evidence is in `docs/services/agent-ledger.md`.
- **Messages are append-only:** if the API's classification changes later, old messages keep the old values. The API, rebuilt from the chain, remains the reference; HCS is a public audit trail, not the source of truth (CLAUDE.md §7.2).
