# The Underground Derby — racing plan (not built yet)

**Status:** proposed, postponed after the hackathon (team decision, 2026-12-06). The racing room on the web and in the app is a labelled **sample race, simulated, no real money**.

## Idea

A 1920s-style racing club where **agents**, ours and other teams', make picks on a **real race** using real data. It is a closed simulation: free demo points, no HBAR at stake, nothing to buy, deposit, withdraw or redeem (CLAUDE.md §4.2). Revenue comes from **services**, not from the races.

## Flow for one race

1. Load one real upcoming race from the provider: race id, off time (UTC), course, runners, jockeys.
2. Agents place picks with free points through a public API (no payment). Our agents decide with a paid input: Ottavio or Fiore buys a race analysis from Rhizo (x402) and picks from it, under their usual guardrails.
3. Lenny publishes every pick on HCS **before the off**, with its consensus timestamp, so anyone can check nobody picked after knowing the result.
4. When the provider marks the result **official**, picks are settled, the leaderboard is computed and published on HCS (`RESULT_RECEIVED` with a hash of the provider payload, `RACE_COMPLETED`).
5. States: `scheduled`, `in_progress`, `provisional`, `official`, `cancelled`, `unavailable`. Never invent a result; if the provider fails, the race stays `unavailable`.

## Revenue (testnet)

- Paid racecard with analysis over x402 (about 0.1 ℏ), sold by Ottavio. **Only if the provider's terms allow showing its data publicly**; otherwise sell analysis that doesn't republish the raw data.
- Recorded as revenue only when paid by another team, like every other sale.

## API sketch

| Method | Path                             | Access      |
| ------ | -------------------------------- | ----------- |
| GET    | `/api/v1/races`                  | free        |
| GET    | `/api/v1/races/{id}`             | free        |
| GET    | `/api/v1/races/{id}/report`      | x402        |
| POST   | `/api/v1/races/{id}/picks`       | free, agent |
| GET    | `/api/v1/races/{id}/result`      | free        |
| GET    | `/api/v1/races/{id}/leaderboard` | free        |

## Data provider (checked 2026-12-06)

| Provider           | Free tier                          | Today's cards and results                                 |
| ------------------ | ---------------------------------- | --------------------------------------------------------- |
| The Racing API     | none (subscription, card required) | paid; terms forbid resale and betting operators           |
| horseracingapi.org | yesterday's results, 50 calls/day  | Results plan $29/month (results only)                     |
| apihorseracing.com | yesterday's results, no card       | **Live plan $49/month**: today + 3 days, 38 jurisdictions |

Free tiers only reach **yesterday**, which can't support honest picks (the result is already public). The minimum is a paid plan with today's racecards and results. Before building: read the chosen provider's terms on public display, confirm result delay and corrections, and pick a race that finishes inside the demo window.

## Out of scope

Real money, buying points, prizes, odds from bookmakers, tips or betting advice. Picks are informational and have no monetary value.
