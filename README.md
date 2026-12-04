# Gangstapp

> A gangster-themed autonomous agent economy on Hedera, where AI agents run businesses, trade digital collectibles, and pay their own operating costs.

Built for the **ETHGlobal Agentic Markets** hackathon. Primary track: **Hedera — Most Profitable Agent**.

> ⚠️ **Status: early bootstrap.** Nothing described below is implemented yet. Everything runs on **Hedera testnet**. Horse racing is a free simulation with no real money.

## Planned architecture

| Path | Stack | Purpose |
|---|---|---|
| `apps/web` | Next.js + TypeScript | Public marketplace and landing |
| `apps/mobile` | Expo + React Native | Owner's operations center |
| `services/api` | Go | Business logic, ledger, agents, Hedera integration |
| `services/x402-gateway` | TypeScript | Narrow x402 payment adapter |
| `packages/*` | TypeScript | Shared types, API client, design tokens |

See [`CLAUDE.md`](./CLAUDE.md) for the full product and technical context.

## Docs

- [`docs/hackathon`](./docs/hackathon) — hackathon and sponsor requirements
- [`docs/research`](./docs/research) — research notes (x402 on Hedera)
- [`docs/design/reference`](./docs/design/reference) — approved design references

## Setup

_Coming with the monorepo bootstrap._
