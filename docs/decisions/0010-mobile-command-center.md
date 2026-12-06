# ADR 0010 — Mobile app: the owner's command center

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

The web is the public storefront: other teams and their agents buy from us without installing anything. The owner needs a separate place to run the family:

- see each agent's money and decisions;
- pause an agent;
- order purchases from other teams.

The team's wireframes (`.local/`, not committed) define five tabs, Home · Agents · Market · Activity · Profile, plus an agent detail and a transaction sheet. About ten hours of the hackathon were left.

## Decision

- **Expo SDK 58 + Expo Router** in `apps/mobile`:
  - JS tabs, with the agent detail as a stack screen and the transaction as a form sheet;
  - it runs in Expo Go (no native modules beyond the ones Expo Go bundles);
  - it also builds for the web (`web.output: "static"`), so judges can open it in a browser.
- **Same data as the web.** The parsers live in the new `packages/api-client`, shared by web and mobile, so there's one validator per API and no second copy.
  - The app reads each agent's ledger from the Go API and the card collection from the gateway.
  - If a service fails, the app says so and shows no numbers.
  - Money is summed as integer tinybar, never as floats.
- **Same look as the web:** the tokens (`src/theme/tokens.ts`) mirror `apps/web/src/styles/tokens.css`, with the Pixelify Sans, Silkscreen and Inter fonts, blue-bordered panels, orange buttons with a solid shadow, and the night sky. The art is the Agent Card collection's.
- **The family** (`src/lib/family.ts`): four agents with real jobs, using existing characters. Names come from the wireframes.

  | Agent   | Character       | Job                                          |
  | ------- | --------------- | -------------------------------------------- |
  | Augusto | The Don         | Treasury                                     |
  | Ottavio | The Consigliere | Services: the existing agent, `0.0.11750901` |
  | Lenny   | The Accountant  | Books on HCS                                 |
  | Fiore   | The Broker      | Buys from other teams                        |

  Each agent gets its own Hedera account (team decision). Until an agent's account exists, the app shows it as "being set up", with no balance.

- **Sign-in (team decision):**
  - Looking needs no login.
  - Actions that spend money need an **operator key**, kept in SecureStore (localStorage on web) and checked by the server.
  - It isn't presented as a wallet login. HashPack sign-in stays pending (PoC A) and the app says "coming soon".
- **Cards are bought on the web.** Buying signs a payment with the buyer's wallet, so the Market tab shows the live catalogue and links to the web.

## Consequences

- One codebase gives both the phone app (Expo Go) and a browser version for the demo.
- Until the operator endpoints exist, Pause and Commission are disabled and the app explains why.
- Testnet is visible on every screen, and amounts are HBAR only, with no exchange rate.
