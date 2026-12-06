# Gangstapp mobile — the Famiglia's command center

The owner's app (ADR 0010). It shows the family treasury, the four agents, their books and the market, with the same data and look as the web. Hedera testnet only.

| Tab      | What it shows                                                                                             |
| -------- | --------------------------------------------------------------------------------------------------------- |
| Home     | Family treasury, profit and loss (external revenue kept apart), alerts, crew, latest moves                |
| Agents   | Augusto, Ottavio, Lenny and Fiore: role, job, status, balance. Tap for books, logs and house rules        |
| Market   | Live Agent Cards (bought on the web), the racing preview (simulation, no money), services we sell and buy |
| Activity | Every ledger movement with filters. Tap for the transaction sheet with its HashScan and HCS proofs        |
| Profile  | Operator key, network, links to the public proofs                                                         |

## Run it

From the repo root, after `pnpm install`:

```bash
pnpm --filter @gangstapp/mobile start      # then scan the QR code with Expo Go
pnpm --filter @gangstapp/mobile web        # the same app in a browser
pnpm --filter @gangstapp/mobile export:web # static web build in apps/mobile/dist
```

The endpoints default to production: `extra` in `app.json` (API, gateway, web). To override them, set `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GATEWAY_URL` or `EXPO_PUBLIC_WEB_URL` (https, or `http://localhost`).

## Quality

```bash
pnpm --filter @gangstapp/mobile lint
pnpm --filter @gangstapp/mobile typecheck
pnpm --filter @gangstapp/mobile test       # exact money maths, family books, row tags
```

## Honest limits

- Augusto, Lenny and Fiore are shown as "being set up" until their Hedera accounts exist.
- "Pause agent" and "Commission Fiore" need the operator endpoints, which aren't built yet, so they're disabled with a note.
- Sign-in is an operator key, not a wallet. HashPack sign-in on mobile is pending (PoC A).
