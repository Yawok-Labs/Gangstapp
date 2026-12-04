# ADR 0001 — Monorepo layout and API foundation

- **Status:** Accepted
- **Date:** 2026-12-04

## Context

Gangstapp has a web app, a mobile app, a Go backend and a small TypeScript x402 gateway (see `CLAUDE.md` §7). They share contracts and must stay in sync, and the team is small.

## Decision

- **Single monorepo.** pnpm workspaces for TypeScript (`apps/*`, `packages/*`, `services/x402-gateway`). The Go API (`services/api`) is its own Go module and is not part of the pnpm workspace.
- **pnpm pinned via `packageManager`** and Corepack, Node version pinned in `.nvmrc`.
- **Go API on the standard library.** `net/http` routing (method + path patterns), `log/slog` JSON logs, no web framework. Fewer dependencies, enough for a REST API; revisit if routing needs grow.
- **API structure:** `cmd/api` (entrypoint and lifecycle), `internal/config` (the only place reading env vars, validated at startup), `internal/httpapi` (routes, handlers, middleware), `internal/logging`. Domain modules (`agents`, `ledger`, `payments`, …) are added under `internal/` as they are built.
- **Uniform JSON errors:** `{"error": {"code", "message"}}` for every error, including 404/405.
- **Baseline middleware:** request ID (validated or generated, echoed in `X-Request-ID`), panic recovery without leaking details, structured request logs.
- **Graceful shutdown** on SIGINT/SIGTERM with a configurable timeout.
- **CI on every PR:** Go (mod tidy check, golangci-lint, race tests, build), Docker image build, TypeScript workspace (format, lint, typecheck, test, build) and gitleaks secret scan. Dependabot for Go, npm, Actions and Docker.

## Consequences

- One PR can change API, clients and contracts together.
- Go and TypeScript tooling stay independent; root `pnpm` scripts do not run Go checks (CI does both).
- PostgreSQL, OpenAPI and the first domain module come in follow-up PRs, each with tests.
