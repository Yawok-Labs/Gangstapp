# Agent Card NFT collection (HTS, testnet)

The **Gangstapp Agent Cards** are an original NFT collection minted with the Hedera Token Service on **testnet**. They are collectibles only: a card gives no control over an agent, no income and no membership (CLAUDE.md §4.1).

| Item             | Value                                                                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Name / symbol    | Gangstapp Agent Cards / `GANGCARD`                                                                                                 |
| Type             | `NON_FUNGIBLE_UNIQUE`, finite supply                                                                                               |
| Characters       | 23 one-of-ones: The Family (The Don, The Accountant, The Broker) and The Night Crew (#004–#023)                                    |
| Editions         | **1 of 1** (team decision, 2026-12-05): max supply 23, serial = card number                                                        |
| Treasury         | the agent account (`AGENT_ACCOUNT_ID`): every unsold card belongs to the agent                                                     |
| Keys             | admin, supply and metadata = agent key. **No** freeze, wipe, KYC, pause or fee keys, so a sold card cannot be frozen or taken back |
| Royalties        | none (MVP: primary sale only)                                                                                                      |
| Token id         | [`0.0.11750923`](https://hashscan.io/testnet/token/0.0.11750923) (created 2026-12-05)                                              |
| Agent / treasury | [`0.0.11750901`](https://hashscan.io/testnet/account/0.0.11750901)                                                                 |

Source of truth: [`packages/collection`](../../packages/collection/src/index.ts) (characters, mint order, HIP-412 metadata), shared by the web and the gateway.

Portraits: `apps/web/public/art/agents/<id>.webp` (512×512 lossless for #004–#023, from the designer's "The Night Crew" delivery). The Night Crew roles and descriptions in `packages/collection` are a **draft pending team review**.

## Metadata

Each serial stores **the URL of its character's HIP-412 JSON** (≤ 100 bytes), for example `https://<web>/nft/metadata/the-don.json`. The web serves those documents from `apps/web/src/app/nft/metadata/[file]/route.ts` with absolute image URLs.

Serials are minted in card-number order (1 The Don … 23 The Announcer), so serial = card number. The script checks that every receipt returns the serials the plan expects.

The metadata key lets the agent update the metadata URL of existing serials if the web domain changes (HIP-657). That update is not scripted yet.

## Create the collection (manual, once)

1. Create a **new** testnet account for the agent, distinct from the buyer test account. Either create it at <https://portal.hedera.com> and fill `AGENT_ACCOUNT_ID`, `AGENT_PRIVATE_KEY` and `AGENT_KEY_TYPE` in the root `.env`, or run
   ```bash
   pnpm --filter @gangstapp/x402-gateway agent:create-account   # funds it with 100 ℏ from the buyer test account
   ```
   which generates an ECDSA key, writes it to `.env` **before** submitting, and fills the account id. Token creation needs ≥ 30 ℏ. The key never leaves `.env` and the hosting secrets.
2. Deploy the web, so that `https://<web>/nft/metadata/the-don.json` answers, and set `NFT_METADATA_BASE_URL=https://<web>`.
3. Check everything without submitting anything:
   ```bash
   pnpm --filter @gangstapp/x402-gateway nft:collection --dry-run
   ```
   This verifies that the key matches the account on-chain, the balance and every metadata URL.
4. Create the token and mint:
   ```bash
   pnpm --filter @gangstapp/x402-gateway nft:collection
   ```
   Copy the printed token id into `.env` as `NFT_TOKEN_ID`, then run it again to finish minting. Re-running is safe: it resumes from the current supply and never mints past 23.
5. Record the token id and the HashScan links in this file.

The script refuses to create a token when the agent already has a `GANGCARD` collection (checked on the Mirror Node), and refuses an `NFT_TOKEN_ID` that is not one of them.

## Evidence (testnet, 2026-12-05)

| Step                                                                                           | Transaction                                                                                                      |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Agent account created, 100 ℏ funding from the team's buyer test account (capital, not revenue) | [`0.0.10486953-1796500087-865805912`](https://hashscan.io/testnet/transaction/0.0.10486953-1796500087-865805912) |
| Token `0.0.11750923` created                                                                   | [token page](https://hashscan.io/testnet/token/0.0.11750923)                                                     |
| Mint serials 1–10                                                                              | [`0.0.11750901-1796500178-171473524`](https://hashscan.io/testnet/transaction/0.0.11750901-1796500178-171473524) |
| Mint serials 11–20                                                                             | [`0.0.11750901-1796500182-050751466`](https://hashscan.io/testnet/transaction/0.0.11750901-1796500182-050751466) |
| Mint serials 21–23                                                                             | [`0.0.11750901-1796500184-994165372`](https://hashscan.io/testnet/transaction/0.0.11750901-1796500184-994165372) |

Mirror Node check: 23 serials, all owned by `0.0.11750901`, metadata `https://gangstapp.vercel.app/nft/metadata/<id>.json` in card order; keys: admin, supply, metadata only.

Costs paid by the agent (operating costs, not revenue): token creation ≈ 22 ℏ, mints ≈ cents.

**Incident:** a second, identical collection `0.0.11750928` was created by mistake. The `.env` was edited without a trailing newline, so `NFT_TOKEN_ID` was not read and the script created a new token (≈ 22 ℏ of testnet HBAR). It is **not** the Gangstapp collection: it was deleted with the admin key ([`0.0.11750901-1796500561-329159775`](https://hashscan.io/testnet/transaction/0.0.11750901-1796500561-329159775)), and the duplicate guard above was added so it cannot happen again.

Funding the agent account and minting are **capital movements and costs, not revenue** (CLAUDE.md §5).

## Sales over x402 (gateway)

The gateway sells each card for **1 ℏ** (testnet, `NFT_PRICE_TINYBAR`). The payment goes to the agent's own account `0.0.11750901`, the same account that delivers the card. Design and trade-offs are in [ADR 0005](../decisions/0005-nft-sales-in-gateway.md).

| Method | Path                                                 | Paid | Purpose                                                             |
| ------ | ---------------------------------------------------- | ---- | ------------------------------------------------------------------- |
| GET    | `/api/v1/nft/collection`                             | free | Collection, price, supply and every card with live status.          |
| GET    | `/api/v1/nft/cards/{serial}`                         | free | One card (`available`, `reserved` or `sold` + owner).               |
| GET    | `/api/v1/nft/cards/{serial}/eligibility?buyer=0.0.x` | free | Checks whether that account can buy the card right now.             |
| POST   | `/api/v1/nft/cards/{serial}/purchase`                | x402 | 402 with the price; pay and retry. Answers 202 + order.             |
| GET    | `/api/v1/nft/orders/{id}`                            | free | Order status, with HashScan links for payment, delivery and refund. |

Buyer requirements:

- an `exact` x402 v2 client on `hedera:testnet` paying HBAR;
- the buyer account must **already be associated** with `0.0.11750923`. Automatic association isn't accepted, because its fee (~$0.05) would be charged to the agent.

Sending an `Idempotency-Key` makes retries safe: the same key and payer get the same order without a second charge.

Reference client: `pnpm --filter @gangstapp/x402-gateway nft:buy --serial <n> [--gateway URL]` (uses the buyer account from `.env`).

### First sale (testnet, 2026-12-05)

Bought by the team's buyer test account `0.0.10486953`. It proves the flow end to end; it **isn't revenue for the track**, because the buyer is ours.

| Step                             | Transaction                                                                                                      |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Payment 1 ℏ buyer → agent (x402) | [`0.0.9185802-1796501524-430194505`](https://hashscan.io/testnet/transaction/0.0.9185802-1796501524-430194505)   |
| Card #23 The Announcer → buyer   | [`0.0.11750901-1796501529-260298945`](https://hashscan.io/testnet/transaction/0.0.11750901-1796501529-260298945) |

Measured economics of that sale:

- the agent received 1 ℏ (1.00000000);
- the delivery cost **1.11317251 ℏ** in fees, because the buyer wasn't associated and Hedera charged the automatic association to the sender;
- result: a loss of ≈ 0.11 ℏ.

That's why sales now require prior association: an ordinary NFT transfer costs ≈ 0.02 ℏ, so the margin is ≈ 0.98 ℏ per card. The facilitator paid the payment transaction's fee.
