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

## Web version (for judges)

The same app is published as a static site, so nobody has to install Expo. `export:web` builds a single-page app into `dist/` (`web.output: "single"` in `app.json`); `vercel.json` rewrites every path to `index.html`, so deep links such as `/agents/fiore` work. In a desktop browser the app is shown in a phone-sized column with a short note for visitors (`src/components/web-frame.tsx`); on phones it is the plain app.

Hosting: a second Vercel project on this repo with **Root Directory `apps/mobile`**. Build settings come from `apps/mobile/vercel.json`; no environment variables are needed (production endpoints are the defaults).

The endpoints default to production: `extra` in `app.json` (API, gateway, web). To override them, set `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GATEWAY_URL` or `EXPO_PUBLIC_WEB_URL` (https, or `http://localhost`).

## Quality

```bash
pnpm --filter @gangstapp/mobile lint
pnpm --filter @gangstapp/mobile typecheck
pnpm --filter @gangstapp/mobile test       # exact money maths, family books, row tags
```

## The operator key

Anyone can open the app and see the family's books: they are public on Hedera anyway. Actions that **change what the agents do** need the operator key:

- **Pause / resume an agent** (Agents → agent → Summary). A paused agent stops its job before any money moves: Ottavio refuses to sell, Lenny stops publishing, Augusto stops topping up, Fiore refuses commissions.
- **Commission Fiore** (Market → Services). Fiore pays Rhizo about 0.06 ℏ from its own account for an AI read of the family's books.

Generate it once with `pnpm --filter @gangstapp/x402-gateway family:operator-key`. It is written to the root `.env` as `OPERATOR_KEY` (never printed). Paste it into the **Profile** tab; the app keeps it in SecureStore on the phone (localStorage on web). The gateway only stores its SHA-256 (`OPERATOR_KEY_SHA256`, a Fly secret), so the server cannot leak the key itself. Anyone holding the key can pause agents and spend Fiore's budget, so share it only with the team. To rotate it, delete both variables from `.env`, run the script again and update the Fly secret. See ADR 0011.

## Honest limits

- Sign-in is a shared operator key, not a wallet. HashPack sign-in on mobile is pending (PoC A).
- Agent status comes from the gateway. If the gateway can't be reached, the app shows "Status unknown" and disables owner actions instead of guessing.
- The Market's racing room is a preview: simulation only, no money, no live race data yet.
- Expo Go needs the latest version (SDK 58). Use `start -- --tunnel` if the phone and computer are on different networks.
