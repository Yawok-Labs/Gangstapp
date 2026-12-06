# Deploying the Go API (Fly.io + Neon)

The Go API serves the agent ledger publicly. It runs as **one Fly.io machine** (`gangstapp-api`, region `iad`), built from `services/api/Dockerfile`. App config: [`services/api/fly.toml`](../../services/api/fly.toml). The database is a **Neon** free Postgres 17 project in AWS us-east-1, next to Fly's `iad`. Testnet only.

Hosting decision: Neon free tier (team, 2026-12-06). No card needed, and it can be moved later with `pg_dump`.

## One-time setup

1. In Neon, create the project (`gangstapp`, Postgres 17, AWS US East 1).
2. Copy the **direct** connection string, with "Connection pooling" off (the host has no `-pooler`). The migrations take a Postgres advisory lock, and that doesn't work through the pooler.
3. Create the app and store the database URL as a secret. It never goes in Git or in `fly.toml`:

   ```bash
   fly apps create gangstapp-api
   fly secrets set -a gangstapp-api --stage DATABASE_URL='postgresql://…?sslmode=require'
   ```

## Deploy

From the repo root:

```bash
pnpm deploy:api
```

On start-up the API applies the embedded migrations, then syncs the agent's transactions from the Mirror Node every 30 s.

## Check

```bash
curl -s https://gangstapp-api.fly.dev/healthz
curl -s https://gangstapp-api.fly.dev/api/v1/agents/0.0.11750901/ledger/summary
```

`ledgerBalance` in the summary must equal the agent's balance on [HashScan](https://hashscan.io/testnet/account/0.0.11750901).

## Notes

- Keep a single machine (`--ha=false`). Running two would be safe, because inserts are idempotent and migrations are locked, but it isn't needed.
- The ledger is rebuilt from the chain. If the database is lost, a new empty one fills itself on the first sync.
