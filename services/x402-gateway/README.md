# @gangstapp/x402-gateway

Narrow x402 payment adapter for **Hedera testnet**. It protects HTTP resources with x402, verifies and settles through an external facilitator, and emits receipts. Business logic and the ledger belong to the Go API ([ADR 0003](../../docs/decisions/0003-x402-gateway.md)).

Full PoC guide, status and evidence: [`docs/poc/x402-hedera`](../../docs/poc/x402-hedera/README.md).

| Command                              | What it does                                                    |
| ------------------------------------ | --------------------------------------------------------------- |
| `pnpm dev` / `pnpm start`            | Run the gateway on `:8402` (reads `.env`)                       |
| `pnpm test`                          | Unit + in-process tests (fake facilitator, no network, no keys) |
| `pnpm lint` / `typecheck` / `build`  | Static checks and compile to `dist/`                            |
| `pnpm poc:supported`                 | What live facilitators advertise for Hedera                     |
| `pnpm poc:pay`                       | Pay a URL from the buyer account and verify on the Mirror Node  |
| `pnpm poc:retry-check`               | Same `Idempotency-Key` twice → exactly one charge               |
| `pnpm poc:verify-tx <id> --pay-to …` | Check any transaction against an expected transfer              |
| `pnpm poc:associate [--token 0.0.x]` | Associate the buyer with an HTS token (e.g. testnet USDC)       |

Endpoints: `GET /healthz` (free), `GET /api/v1/poc/report` (paid, sample content).

Configuration lives in [`.env.example`](./.env.example). The gateway needs **no private key**.
