# @gangstapp/x402-gateway

Narrow x402 payment adapter for **Hedera testnet**. It protects HTTP resources with x402, verifies and settles through an external facilitator, and emits receipts. Business logic and the ledger belong to the Go API ([ADR 0003](../../docs/decisions/0003-x402-gateway.md)).

Full PoC guide, status and evidence: [`docs/poc/x402-hedera`](../../docs/poc/x402-hedera/README.md).

| Command                              | What it does                                                    |
| ------------------------------------ | --------------------------------------------------------------- |
| `pnpm dev` / `pnpm start`            | Run the gateway on `:8402` (reads root `.env`)                  |
| `pnpm test`                          | Unit + in-process tests (fake facilitator, no network, no keys) |
| `pnpm lint` / `typecheck` / `build`  | Static checks and compile to `dist/`                            |
| `pnpm poc:doctor`                    | Check `.env`, key ↔ account, balances (never prints secrets)    |
| `pnpm poc:supported`                 | What live facilitators advertise for Hedera                     |
| `pnpm poc:pay`                       | Pay a URL from the buyer account and verify on the Mirror Node  |
| `pnpm poc:retry-check`               | Same `Idempotency-Key` twice → exactly one charge               |
| `pnpm poc:verify-tx <id> --pay-to …` | Check any transaction against an expected transfer              |
| `pnpm poc:associate [--token 0.0.x]` | Associate the buyer with an HTS token (e.g. testnet USDC)       |

Deploy (Fly.io, Docker): [`docs/services/x402-gateway-deploy.md`](../../docs/services/x402-gateway-deploy.md).

Endpoints: `GET /healthz` (free), `GET /api/v1/poc/report` (paid, sample content).

Configuration: the `X402_*` / `HEDERA_*` variables in the root [`.env.example`](../../.env.example), copied to the repo-root `.env`. The gateway needs **no private key**.
