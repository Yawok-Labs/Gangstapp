# Contributing

## Branches

`main` is protected: every change lands through a pull request with green CI.

Branch names follow `<type>/<short-kebab-description>`, using the same types as commits:

| Type       | Use for                              |
| ---------- | ------------------------------------ |
| `feat`     | New user-facing behavior             |
| `fix`      | Bug fixes                            |
| `chore`    | Tooling, setup, maintenance          |
| `docs`     | Documentation only                   |
| `refactor` | Code changes without behavior change |
| `test`     | Adding or fixing tests               |
| `ci`       | CI/CD configuration                  |

Examples: `feat/web-landing`, `fix/api-health-status`, `chore/bootstrap-monorepo`.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/), in English, imperative mood, at most 14 words:

```
<type>(<optional scope>): <subject>
```

Examples: `feat(web): add racing room panel with countdown`, `fix(api): return JSON body on 405 responses`.

Scopes match top-level areas: `api`, `web`, `mobile`, `gateway`, `ci`, `deps`, `docs`.

## Before opening a PR

```bash
pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build
(cd services/api && make check)
```

- Add or update tests with every change.
- Never commit secrets, private keys or real credentials. Use `.env` (ignored) and document new variables in `.env.example`.
- Record significant technical decisions as an ADR in `docs/decisions/`.
