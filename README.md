# Gangstapp

> A gangster-themed autonomous agent economy on Hedera, where AI agents run businesses, trade digital collectibles, and pay their own operating costs.

Built for the **ETHGlobal Agentic Markets** hackathon. Primary track: **Hedera — Most Profitable Agent**.

> ⚠️ **Status: early bootstrap.** Most of what is described below is not implemented yet; see each PoC's status table. Everything runs on **Hedera testnet**. Horse racing is a free simulation with no real money.

## Planned architecture

| Path                    | Stack                | Purpose                                            |
| ----------------------- | -------------------- | -------------------------------------------------- |
| `apps/web`              | Next.js + TypeScript | Public marketplace and landing                     |
| `apps/mobile`           | Expo + React Native  | Owner's operations center                          |
| `services/api`          | Go                   | Business logic, ledger, agents, Hedera integration |
| `services/x402-gateway` | TypeScript           | Narrow x402 payment adapter                        |
| `packages/*`            | TypeScript           | Shared types, API client, design tokens            |

See [`CLAUDE.md`](./CLAUDE.md) for the full product and technical context.

## Docs

- [`docs/hackathon`](./docs/hackathon) — hackathon and sponsor requirements
- [`docs/research`](./docs/research) — research notes (x402 on Hedera)
- [`docs/design/reference`](./docs/design/reference) — approved design references
- [`docs/design/tokens.md`](./docs/design/tokens.md) — colors, fonts and design unit
- [`docs/decisions`](./docs/decisions) — architecture decision records (ADRs)
- [`docs/poc/x402-hedera`](./docs/poc/x402-hedera) — PoC C: x402 payments on Hedera testnet (status and evidence)

## Requirements

- Node.js 24 (see `.nvmrc`) with Corepack enabled: `corepack enable`
- Go 1.27+
- Docker (optional, to build the API image)

## Setup

```bash
corepack enable
pnpm install
cp .env.example .env
```

## Commands

| Where                   | Command                                      | What it does                                                                                 |
| ----------------------- | -------------------------------------------- | -------------------------------------------------------------------------------------------- |
| root                    | `pnpm format` / `pnpm format:check`          | Prettier on TS, JSON, YAML and Markdown                                                      |
| root                    | `pnpm lint` / `typecheck` / `test` / `build` | Run the script in every workspace package                                                    |
| `apps/web`              | `pnpm --filter @gangstapp/web dev`           | Start the web app on `:3000`                                                                 |
| `apps/web`              | `pnpm --filter @gangstapp/web e2e`           | Playwright e2e tests (once: `pnpm --filter @gangstapp/web exec playwright install chromium`) |
| `apps/web`              | `pnpm --filter @gangstapp/web screenshots`   | Capture the landing at all target resolutions into `apps/web/screenshots/`                   |
| `services/api`          | `make help`                                  | List API commands                                                                            |
| `services/api`          | `make run`                                   | Start the API on `:8080` (`GET /healthz`, `GET /api/v1/health`)                              |
| `services/api`          | `make test`                                  | Go tests with race detector and coverage                                                     |
| `services/api`          | `make lint`                                  | golangci-lint (pinned version)                                                               |
| `services/api`          | `make build`                                 | Build `bin/api`                                                                              |
| `services/x402-gateway` | `pnpm --filter @gangstapp/x402-gateway dev`  | Start the x402 gateway on `:8402` (needs `services/x402-gateway/.env`)                       |

## Contributing

See [`CONTRIBUTING.md`](./CONTRIBUTING.md) for branches, commits and the PR checklist. Architecture decisions live in [`docs/decisions`](./docs/decisions).
