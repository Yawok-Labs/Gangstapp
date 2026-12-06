# Agent ledger (Go + Postgres)

Every income and cost of the agent account `0.0.11750901`, built only from its on-chain transactions. Why it works this way: [ADR 0007](../decisions/0007-agent-ledger-from-chain.md). Code: `services/api/internal/ledger`, `internal/postgres`, `internal/hedera`.

## Run it locally

```bash
docker compose up -d postgres            # Postgres 17 on 127.0.0.1:5432
cd services/api
DATABASE_URL="postgres://gangstapp:gangstapp@127.0.0.1:5432/gangstapp?sslmode=disable" \
LEDGER_AGENT_ACCOUNTS=0.0.11750901 \
LEDGER_TEAM_ACCOUNTS=0.0.10486953,0.0.10486473 \
make run
curl -s localhost:8080/api/v1/agents/0.0.11750901/ledger/summary
curl -s "localhost:8080/api/v1/agents/0.0.11750901/ledger?limit=20"
```

The first sync reads the account's whole history (a few seconds). After that, only new transactions are read, every `LEDGER_SYNC_INTERVAL`.

## How a transaction is classified

| On-chain                                            | Entry                               |
| --------------------------------------------------- | ----------------------------------- |
| x402 payment received (fee paid by the facilitator) | `revenue / x402_payment`            |
| … paid by a team account                            | same, with `eligibleRevenue: false` |
| HBAR received any other way (team, faucet)          | `funding`                           |
| Fee of token creation, mint, association            | `expense / fee_setup` (one-off)     |
| Fee of an NFT delivery                              | `expense / fee_delivery`            |
| Agent pays another x402 service                     | `expense / x402_input`              |
| HBAR sent with the `Gangstapp refund` memo          | `refund`                            |
| HBAR sent to a team account                         | `withdrawal`                        |
| Failed transaction                                  | only its fee                        |

## Round trips ("I buy yours, you buy mine")

Revenue from an account outside the team that the agent **also paid** for something is reported as `roundTrip`, apart from `external`. Two places show it:

- in the summary: `revenue.roundTrip` and `sales.roundTrip`;
- on each entry: `roundTrip: true` and `eligibleRevenue: false`.

It's computed when reading, so a later purchase from a former customer turns that customer's earlier payments into round trips. Refunds and team withdrawals don't count as purchases. This keeps `external` to revenue we can defend in front of the judges. Example: if Rhizo ever bought a report, that sale would show as a round trip, because the agent pays Rhizo for inference.

## On HCS

The gateway publishes every ledger transaction, as the agent, to topic [`0.0.11757512`](https://hashscan.io/testnet/topic/0.0.11757512) (ADR 0009).

- **Format:** one `gangstapp.ledger/1` message per transaction.
- **Ordering and gaps:** it uses the topic itself as the cursor, so there are no duplicates after restarts. It skips its own HCS submissions, so publishing can't feed itself.
- **Read it:** `curl -s "https://testnet.mirrornode.hedera.com/api/v1/topics/0.0.11757512/messages?limit=100"` (messages are base64 JSON).

Evidence (2026-12-06):

- `pnpm hcs:topic` created the topic: [`0.0.11750901@1796536123.917321234`](https://hashscan.io/testnet/transaction/0.0.11750901@1796536123.917321234) (setup fee 0.40113118 ℏ).
- `pnpm hcs:publish` published the 27 transactions recorded so far (sequence numbers 1–27).
- A second run published 0 messages.
- After the HCS fees were synced, the ledger balance and the on-chain balance were both 36.64661104 ℏ.

## On the web

`/ledger` and `/es/ledger` show the profit and loss and the latest movements, each with its HashScan link. The page reads the public API from the server, refreshes every 30 s, and says so plainly when the API is unavailable. Configure it with `NEXT_PUBLIC_API_URL=https://gangstapp-api.fly.dev` (Vercel).

## Check it against the chain

`ledgerBalance` in the summary must equal the account's balance on [HashScan](https://hashscan.io/testnet/account/0.0.11750901).

On 2026-12-06, after the first production sales: funding 100 ℏ + revenue 2.2 ℏ − expenses 64.96102228 ℏ = **37.23897772 ℏ**, equal to the on-chain balance.

That day's figures:

- revenue 2.2 ℏ from 4 sales: 2 cards and 2 reports, all paid by the team's buyer, so **external revenue is 0**;
- operating profit +1.06 ℏ;
- setup fees 63.82 ℏ (token creation, including a duplicate token, and minting 23 cards).

## Not included yet

- Product labels (which card or report a payment bought): next, from gateway receipts.
- Costs the team pays off-chain (hosting).
- HTS token amounts.
- Deployment: Fly.io with Neon Postgres, see [api-deploy.md](api-deploy.md).
