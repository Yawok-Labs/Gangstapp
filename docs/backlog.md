# Backlog

Living list of pending work. Order = priority. Update it in the same PR that finishes or changes an item.

Decisions taken on 2026-12-05 (team):

- External agents can buy over x402 on Hedera testnet: **Agent Card NFTs** (HTS) and a **paid agent report**.
- Initial prices (configurable, testnet HBAR, no real value): **NFT 1 ℏ**, **report 0.1 ℏ**.
- Hosting: **web on Vercel**, **x402 gateway on Railway**.
- Custody: a **new testnet account dedicated to the agent**. Its key lives only as a hosting secret (never in Git, logs, HCS or the client). Testnet only.
- Horse racing goes **last**.

## Now — public launch for other hackathon teams (target: 2026-12-05)

1. [x] Web: no dead links. Pages that are not built yet say so honestly; sample data is labelled.
2. [x] Agent account and HTS NFT collection on testnet (create token, mint the editions, metadata served by the web). **Done:** agent `0.0.11750901`, collection `0.0.11750923` (23 one-of-ones minted, docs/nft/README.md). Duplicate `0.0.11750928` created by mistake and deleted.
3. [x] Gateway: free catalog + paid NFT purchase over x402 (precheck association **before** charging, transfer after settle, delivery status, no double charge). **Done:** ADR 0005, first testnet sale in docs/nft/README.md. Buyers must be pre-associated (auto-association fee would exceed the price).
4. [x] Gateway: paid report over x402 (0.1 ℏ), with a free sample. **Done:** account health report from public Mirror Node data (docs/services/account-health-report.md).
5. [x] Web: Developers page (discovery, curl, x402 flow, testnet setup) and Collection page with live availability. **Done:** also a Reports page with the live free sample. Pages read the gateway from `NEXT_PUBLIC_GATEWAY_URL` (set it on Vercel after the Railway deploy).
6. [ ] Deploy (Vercel + Railway), end-to-end purchase from an account that is not the agent's, Discord announcement.

5b. [x] Web in English and Spanish: English at the root, Spanish under `/es`, EN/ES switcher (ADR 0006). Also fixes the inner-page navbar overflow at ~1280px.

## Next — track requirements (Hedera "Most Profitable Agent")

- [ ] Ledger of income and costs per agent (Go + Postgres), fed by gateway receipts; separate funding/faucet from revenue.
- [ ] Agent pays for an input (inference/data) from another team's x402 service (`poc:pay`).
- [ ] Persist idempotency and orders in Postgres owned by Go (today: in memory in the gateway; orders optionally in a JSONL file). The gateway must run as a single instance until then.
- [ ] Move NFT sale/report business logic from the gateway into Go once Go has DB + Hedera SDK (ADR 0005 records the temporary exception).
- [ ] Ledger published on HCS; discovery directory / identity (HCS-14 or ERC-8004) — extras.
- [ ] README: setup, architecture, economic model; demo video ≤ 5 min.

## Later

- [ ] Wallet login on web (HashPack / WalletConnect, challenge + signature verified in Go).
- [ ] Authenticated web area: My Dashboard, My NFTs, transaction history, profile.
- [ ] OpenAPI contract (`docs/api/openapi.yaml`) and generated `packages/api-client` (the web validates gateway responses by hand in `apps/web/src/lib/gateway.server.ts` until then).
- [ ] Review the Spanish copy (ADR 0006) with a native speaker, especially the hero ("Haz tu jugada") and card roles.
- [ ] Mobile app (Expo) after PoC A (HashPack deep links).
- [ ] Review the Night Crew roles/descriptions drafted in `packages/collection`.
- [ ] Design: final fonts, review hero copy ("race for rewards", "HIGHER STAKES") against the simulation positioning.
- [ ] Racing: PoC B (The Racing API credentials, licence), Racing Room with real data, free simulated predictions. **Last.**
- [ ] LICENSE decision.
