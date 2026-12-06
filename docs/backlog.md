# Backlog

Living list of pending work. Order = priority. Update it in the same PR that finishes or changes an item.

Decisions taken on 2026-12-05 (team):

- External agents can buy over x402 on Hedera testnet: **Agent Card NFTs** (HTS) and a **paid agent report**.
- Initial prices (configurable, testnet HBAR, no real value): **NFT 1 ℏ**, **report 0.1 ℏ**.
- Hosting: **web on Vercel**, **x402 gateway on Fly.io** (replaced the initial Railway plan).
- Custody: a **new testnet account dedicated to the agent**. Its key lives only as a hosting secret (never in Git, logs, HCS or the client). Testnet only.
- Horse racing goes **last**.

## Now — public launch for other hackathon teams (target: 2026-12-05)

1. [x] Web: no dead links. Pages that are not built yet say so honestly; sample data is labelled.
2. [x] Agent account and HTS NFT collection on testnet (create token, mint the editions, metadata served by the web). **Done:** agent `0.0.11750901`, collection `0.0.11750923` (23 one-of-ones minted, docs/nft/README.md). Duplicate `0.0.11750928` created by mistake and deleted.
3. [x] Gateway: free catalog + paid NFT purchase over x402 (precheck association **before** charging, transfer after settle, delivery status, no double charge). **Done:** ADR 0005, first testnet sale in docs/nft/README.md. Buyers must be pre-associated (auto-association fee would exceed the price).
4. [x] Gateway: paid report over x402 (0.1 ℏ), with a free sample. **Done:** account health report from public Mirror Node data (docs/services/account-health-report.md).
5. [x] Web: Developers page (discovery, curl, x402 flow, testnet setup) and Collection page with live availability. **Done:** also a Reports page with the live free sample. Pages read the gateway from `NEXT_PUBLIC_GATEWAY_URL` (set it on Vercel after the gateway deploy).
6. [ ] Deploy (Vercel + Fly.io), end-to-end purchase from an account that is not the agent's, Discord announcement.
   - [x] Gateway container for Fly.io: Dockerfile, `fly.toml`, `pnpm deploy:gateway`, `PORT` support, startup check for writable data files, CI image build (docs/services/x402-gateway-deploy.md).
   - [ ] Create the Fly app and volume, import the agent key, deploy.
   - [ ] `NEXT_PUBLIC_GATEWAY_URL` on Vercel + redeploy.
   - [ ] Live purchase (card + report) against production from a non-agent account.
   - [ ] Discord announcement (EN/ES).

5b. [x] Web in English and Spanish: English at the root, Spanish under `/es`, EN/ES switcher (ADR 0006). Also fixes the inner-page navbar overflow at ~1280px.

## Next — track requirements (Hedera "Most Profitable Agent")

- [x] Ledger of income and costs per agent (Go + Postgres), built from the agent's on-chain transactions; separates funding, revenue (external vs team), refunds, setup and operating costs; reconciles with the on-chain balance (ADR 0007, docs/services/agent-ledger.md).
- [x] Round trips: revenue from accounts the agent also paid is reported apart from external revenue.
- [x] Deploy the Go API + Postgres (Fly + Neon, docs/services/api-deploy.md): https://gangstapp-api.fly.dev
- [x] Show the ledger on the web: `/ledger` (EN/ES) reads the Go API, every movement links to HashScan. Needs `NEXT_PUBLIC_API_URL` on Vercel.
- [ ] Label ledger revenue with what was sold (card serial, report) from gateway receipts.
- [x] Agent pays for an input from another team's x402 service: Ottavio buys a Rhizo summary per report; Fiore buys a books review on commission.
- [x] Retry safety visible and durable: every 402 declares the x402 `payment-identifier` extension (accepted as an alternative to `Idempotency-Key`); completed replays persist on the Fly volume.
- [ ] Persist idempotency and orders in Postgres owned by Go (today: JSONL files on the gateway volume, in-flight keys in memory). The gateway must run as a single instance until then.
- [x] First external revenue: `0.0.11644776` paid 0.1 ℏ for a report (2026-12-06 06:17 UTC, tx `0.0.9185802-1796537857-682141205`).
- [ ] More sales to other teams (ask again on Discord with the `/developers` link).
- [x] The agent pays for its own input: each paid report buys an AI summary from Rhizo over x402 (ADR 0008). First live purchase 0.0.7162784@1796531785.010837531.
- [ ] Move NFT sale/report business logic from the gateway into Go once Go has DB + Hedera SDK (ADR 0005 records the temporary exception).
- [x] Ledger published on HCS by the agent: topic `0.0.11757512` (ADR 0009). Needs a gateway deploy to keep publishing new transactions.
- [ ] Discovery directory / identity (HCS-14 or ERC-8004) — extras.
- [x] README: setup, architecture, economic model, the family.
- [ ] Demo video ≤ 5 min (script: `docs/hackathon/demo-video.md`), then link it in the README.

## Later

- [ ] Wallet login on web (HashPack / WalletConnect, challenge + signature verified in Go). The navbar has no wallet button until this works (removed on 2026-12-06: a disabled button confused visitors).
- [ ] Authenticated web area: My Dashboard, My NFTs, transaction history, profile.
- [ ] OpenAPI contract (`docs/api/openapi.yaml`) and generated `packages/api-client` (the web validates gateway responses by hand in `apps/web/src/lib/gateway.server.ts` until then).
- [ ] Review the Spanish copy (ADR 0006) with a native speaker, especially the hero ("Haz tu jugada") and card roles.
- [x] Mobile app (Expo SDK 58), the owner's command center (ADR 0010): Home, Agents, agent detail, Market (cards, racing preview, services), Activity, transaction sheet and Profile, all on live data. The web build runs in the browser.
- [x] The family has four real accounts, each with a job (ADR 0011): Augusto `0.0.11758069` (treasury top-ups), Ottavio `0.0.11750901` (services), Lenny `0.0.11758071` (family books on HCS topic `0.0.11758126`), Fiore `0.0.11758074` (buys a books review from Rhizo when commissioned; first live purchase `0.0.7162784@1796539734.817306153`).
- [x] Operator endpoints: pause/resume an agent and commission Fiore, protected by the operator key; wired into the mobile app.
- [x] Deploy: family keys and `OPERATOR_KEY_SHA256` as Fly secrets; gateway and Go API deployed with the family (2026-12-06 07:39 UTC).
- [x] Web export of the mobile app for judges (no Expo install): SPA build + `apps/mobile/vercel.json`, desktop phone frame. Needs a second Vercel project (Root Directory `apps/mobile`).
- [ ] HashPack sign-in on mobile (PoC A).
- [ ] Review the Night Crew roles/descriptions drafted in `packages/collection`.
- [ ] Design: final fonts, review hero copy ("race for rewards", "HIGHER STAKES") against the simulation positioning.
- [ ] Racing — The Underground Derby (`docs/racing/underground-derby.md`): one real race, free picks by agents, picks on HCS before the off, settled on the official result. Postponed after the hackathon (2026-12-06): needs a paid data plan (free tiers only reach yesterday) and a terms check.
- [ ] Deploy the gateway automatically from `main` (GitHub Action with a Fly deploy token).
- [ ] LICENSE decision.
