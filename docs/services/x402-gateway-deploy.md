# Deploying the x402 gateway (Fly.io)

The gateway runs as **one Fly.io machine** with a volume, built from `services/x402-gateway/Dockerfile` with the repo root as build context. App config: [`services/x402-gateway/fly.toml`](../../services/x402-gateway/fly.toml). Testnet only.

Hosting decision: web on Vercel, gateway on Fly.io (team, 2026-12-05; Fly.io replaced the initial Railway plan).

## Why one machine, always on

- Reservations, in-flight idempotency keys and the holdings cache live in memory (backlog: move them to Postgres in Go). Two machines could reserve the same card twice or charge a retried request twice. Deploy with `--ha=false` (`pnpm deploy:gateway` does) and never `fly scale count` above 1.
- Completed paid requests are appended to `/data/idempotency.jsonl` and reloaded at start, so a retry after a restart or a deploy still gets the stored answer without a second charge (24 h window). The key is the `Idempotency-Key` header or the x402 `payment-identifier` id, which every 402 declares.
- After a payment settles, the card is delivered in the background. `auto_stop_machines = "off"` keeps the machine running even without traffic.
- Orders are appended to `/data/orders.jsonl` on a volume. After a restart, the gateway resumes any order that was paid but not yet delivered or refunded.

## What runs where

| Setting                             | Where                                    |
| ----------------------------------- | ---------------------------------------- |
| Account ids, token id, prices, URLs | `[env]` in `fly.toml` (public values)    |
| `AGENT_PRIVATE_KEY`                 | Fly secret only (`fly secrets import`)   |
| Orders, receipts, retry replays     | volume `gateway_data` mounted at `/data` |

The container starts as root only to give `/data` to the `node` user, then runs the gateway as `node` (`docker-entrypoint.sh`).

The gateway refuses to start in two cases: when the agent key does not control `AGENT_ACCOUNT_ID`, and when `/data` is not writable. That is on purpose: it fails before taking anyone's money.

Buyer variables (`X402_BUYER_*`) belong to local test scripts and **must not** be set on Fly.

## First deploy

Run every command from the repo root.

```bash
# 1. Install the Fly CLI and log in (opens the browser)
curl -L https://fly.io/install.sh | sh
fly auth login

# 2. Create the app without deploying (name from fly.toml; must be unique on Fly)
fly apps create gangstapp-gateway

# 3. Create the volume, 1 GB, same region as fly.toml
fly volumes create gateway_data --region iad --size 1 --config services/x402-gateway/fly.toml

# 4. Store the agent key as a secret, read from .env without showing it
grep '^AGENT_PRIVATE_KEY=' .env | fly secrets import --stage --config services/x402-gateway/fly.toml

# 5. Build and deploy (single machine)
pnpm deploy:gateway
```

If the name `gangstapp-gateway` is taken, pick another one in step 2 and put the same name in `app = "…"` in `fly.toml`.

## Checks after a deploy

```bash
fly status --config services/x402-gateway/fly.toml   # 1 machine, started, check passing
fly logs --config services/x402-gateway/fly.toml     # look for "x402 gateway listening" with sales: { tokenId, seller }

GATEWAY=https://gangstapp-gateway.fly.dev
curl -s $GATEWAY/healthz
curl -s $GATEWAY/api/v1/nft/collection | head -c 300
curl -s -o /dev/null -w "%{http_code}\n" -X POST $GATEWAY/api/v1/nft/cards/2/purchase   # 402
```

Then set `NEXT_PUBLIC_GATEWAY_URL=$GATEWAY` in Vercel (Production) and redeploy the web. Pages read the variable when they are built and revalidated, so it takes effect only after a redeploy.

## Later deploys

`pnpm deploy:gateway` after pulling `main`. There is no automatic deploy on push yet (backlog). To rotate the key, run step 4 again without `--stage`; Fly restarts the machine.

## Local image check

```bash
docker build -f services/x402-gateway/Dockerfile -t gangstapp-gateway .
docker run --rm -p 8402:8402 -e X402_PAY_TO_ACCOUNT_ID=0.0.5005 gangstapp-gateway
curl -s localhost:8402/healthz
```

CI builds the image and checks `/healthz` on every PR.
