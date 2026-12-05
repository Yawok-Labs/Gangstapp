# ADR 0006 — Web in English and Spanish

- **Status:** Accepted
- **Date:** 2026-12-05

## Context

The team wants the public web in English and Spanish before the launch on Discord. The web had one English dictionary (`apps/web/src/i18n`) and the lint rule `react/jsx-no-literals` keeps all UI copy there. Agents and judges integrate over the API, which is English.

## Decision

- **Scope:** everything a person sees on the web. That covers pages, navigation, status messages, report signals, and card roles and species. The gateway API, code and repo docs stay in English. Character names, crew names and the brand stay in English because they're proper nouns. On-chain NFT metadata (HIP-412) stays English.
- **URLs:** English at the root (`/collection`), Spanish under `/es` (`/es/collection`). Existing links keep working, and each language has its own shareable URL. `/en/...` redirects to the root URL, so every page has one canonical URL.
- **Routing:**
  - Every page lives under `app/[locale]`. Only `en` and `es` exist (`dynamicParams = false`), and every page is prerendered for both.
  - `src/proxy.ts` rewrites root paths to `/en/...` without changing the URL. The rules are a pure function in `src/i18n/routing.ts`, unit-tested.
  - The NFT metadata API, Next internals and files skip the proxy.
- **Language choice:**
  - An EN/ES link in the navbar opens the same page in the other language.
  - A Spanish browser that opens `/` for the first time goes to `/es`.
  - A `NEXT_LOCALE` cookie remembers the language in use, so the home page stops redirecting once someone picks English.
- **Dictionaries:** `es.ts` is typed as `Dictionary`, so a missing key fails `tsc`. A test also checks that every Spanish string keeps the same `{placeholders}` and `code` marks as English.
- **Locale in components:** server components read it with `next/root-params` (`src/i18n/server.ts`). Its types come from `next typegen`, which now runs before `tsc` in `pnpm typecheck`.
- Pages declare `<html lang>`, a canonical URL and hreflang alternates.

## Consequences

- Every new UI string needs both translations; the type system and tests enforce it.
- The proxy runs on every page request: small, no dictionary imports.
- Translations are a first version by the team's engineering assistant; a native-speaker review is in the backlog.
- Inner pages now scale the navbar with the viewport like the landing, which fixes the navbar overflow at ~1280px.
