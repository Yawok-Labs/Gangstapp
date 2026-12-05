# Agent Card NFT collection (HTS, testnet)

The **Gangstapp Agent Cards** are an original NFT collection minted with the Hedera Token Service on **testnet**. They are collectibles only: a card gives no control over an agent, no income and no membership (CLAUDE.md §4.1).

| Item          | Value                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Name / symbol | Gangstapp Agent Cards / `GANGCARD`                                                                                                 |
| Type          | `NON_FUNGIBLE_UNIQUE`, finite supply                                                                                               |
| Characters    | 23 one-of-ones: The Family (The Don, The Accountant, The Broker) and The Night Crew (#004–#023)                                    |
| Editions      | **1 of 1** (team decision, 2026-12-05): max supply 23, serial = card number                                                        |
| Treasury      | the agent account (`AGENT_ACCOUNT_ID`): every unsold card belongs to the agent                                                     |
| Keys          | admin, supply and metadata = agent key. **No** freeze, wipe, KYC, pause or fee keys, so a sold card cannot be frozen or taken back |
| Royalties     | none (MVP: primary sale only)                                                                                                      |
| Token id      | _set after the first run_                                                                                                          |

Source of truth: [`packages/collection`](../../packages/collection/src/index.ts) (characters, mint order, HIP-412 metadata), shared by the web and the gateway.

Portraits: `apps/web/public/art/agents/<id>.webp` (512×512 lossless for #004–#023, from the designer's "The Night Crew" delivery). The Night Crew roles and descriptions in `packages/collection` are a **draft pending team review**.

## Metadata

Each serial stores **the URL of its character's HIP-412 JSON** (≤ 100 bytes), for example `https://<web>/nft/metadata/the-don.json`. The web serves those documents from `apps/web/src/app/nft/metadata/[file]/route.ts` with absolute image URLs.

Serials are minted in card-number order (1 The Don … 23 The Announcer), so serial = card number. The script checks that every receipt returns the serials the plan expects.

The metadata key lets the agent update the metadata URL of existing serials if the web domain changes (HIP-657). That update is not scripted yet.

## Create the collection (manual, once)

1. Create a **new** testnet account for the agent at <https://portal.hedera.com> (Testnet). It must not be the buyer test account. Fund it with at least 50 ℏ (faucet).
2. Put it in the root `.env`: `AGENT_ACCOUNT_ID`, `AGENT_PRIVATE_KEY`, `AGENT_KEY_TYPE`. The key never leaves `.env` and the hosting secrets.
3. Deploy the web, so that `https://<web>/nft/metadata/the-don.json` answers, and set `NFT_METADATA_BASE_URL=https://<web>`.
4. Check everything without submitting anything:
   ```bash
   pnpm --filter @gangstapp/x402-gateway nft:collection --dry-run
   ```
   This verifies that the key matches the account on-chain, the balance and every metadata URL.
5. Create the token and mint:
   ```bash
   pnpm --filter @gangstapp/x402-gateway nft:collection
   ```
   Copy the printed token id into `.env` as `NFT_TOKEN_ID`, then run it again to finish minting. Re-running is safe: it resumes from the current supply and never mints past 23.
6. Record the token id and the HashScan links in this file.

Funding the agent account and minting are **capital movements and costs, not revenue** (CLAUDE.md §5).
