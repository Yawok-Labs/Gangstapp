# PoC C — x402 payments on Hedera testnet

Goal (CLAUDE.md §15): prove that a Gangstapp service can **charge** another account over x402 on Hedera testnet, that the charge is **verifiable on-chain**, that a **retry is not charged twice**, and that our agent can **buy** an input from someone else's x402 service the same way.

Code: [`services/x402-gateway`](../../../services/x402-gateway). Decision record: [ADR 0003](../../decisions/0003-x402-gateway.md).

## Status

| Check (CLAUDE.md §15 PoC C)                                    | Status                | Evidence                                                                                                                 |
| -------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| SDK versions and real capabilities confirmed                   | ✅ Done               | `@x402/*` 2.33.0 installed and pinned; types read from the installed packages, not from memory                           |
| Facilitators advertise `exact` on `hedera:testnet`             | ✅ Done (2026-12-04)  | `pnpm poc:supported`: x402.org, blocky402 and launa all answer `v2 exact hedera:testnet` with a fee payer (output below) |
| Protected endpoint answers a real 402                          | ✅ Done (2026-12-04)  | Gateway started against `https://x402.org/facilitator`; `PAYMENT-REQUIRED` decoded below                                 |
| Pay → settle → resource, double-charge protection (in process) | ✅ Tested with a fake | `test/gateway.test.ts`: real x402 client + Hedera signer, **fake facilitator** (no network). 9 scenarios                 |
| Two distinct testnet accounts created                          | ⏳ Pending (manual)   | Team creates them at portal.hedera.com — see [Run it](#run-it)                                                           |
| Real payment settled and seen on HashScan / Mirror Node        | ⏳ Pending            | `pnpm poc:pay` once `.env` is filled; paste the transaction id here                                                      |
| Retry without double charge on testnet                         | ⏳ Pending            | `pnpm poc:retry-check`                                                                                                   |
| Outbound purchase of an input from another team's x402 service | ⏳ Pending            | `pnpm poc:pay --url <their endpoint>` once a provider on `hedera:testnet` is identified                                  |
| Payment and expense recorded in Go                             | ⏳ Not started        | Gateway emits receipts (JSON log / JSONL); Go ledger ingestion is the next PR                                            |

> Our own two accounts **do not count** as external counterparties for the track (CLAUDE.md §2.1). This PoC proves the mechanism only.

## How it works

```mermaid
sequenceDiagram
  participant B as Buyer (script / other team's agent)
  participant G as x402 gateway (Hono)
  participant F as Facilitator (x402.org)
  participant H as Hedera testnet
  B->>G: GET /api/v1/poc/report
  G-->>B: 402 + PAYMENT-REQUIRED (payTo, asset, amount, feePayer)
  B->>B: sign TransferTransaction (buyer key, fee payer = facilitator)
  B->>G: GET + PAYMENT-SIGNATURE + Idempotency-Key
  G->>F: verify
  F-->>G: valid, payer
  G->>G: handler builds the response
  G->>F: settle
  F->>H: co-sign as fee payer, submit
  H-->>F: receipt SUCCESS
  F-->>G: transaction id
  G->>G: receipt (log / JSONL)
  G-->>B: 200 + body + PAYMENT-RESPONSE
  B->>H: Mirror Node: check result, payTo, asset, amount
```

- **Who pays fees:** the facilitator's fee-payer account (`extra.feePayer` in the 402). The buyer pays only the price.
- **Asset:** HBAR by default (`0.0.0`, amounts in tinybars; default price 1 000 000 = 0.01 HBAR). Testnet USDC (`0.0.429274`, 6 decimals) works too, but both accounts must be associated with the token first.
- **Network:** the gateway refuses to start with anything other than `hedera:testnet`, and checks at startup that the facilitator really supports it.
- **No keys on the server:** the gateway only knows the seller's account id. Only the buyer scripts need a key, read from a local, gitignored `.env`.

### Double-charge protection

A client that lost a response retries with the **same `Idempotency-Key`** (and, being an x402 client, a fresh payment). The gateway uses x402 server hooks:

1. **After verify:** the facilitator has proven who the payer is. If that key already completed for the same payer, the handler is skipped and the stored body is returned. Another payer gets an error; a key still in flight is rejected, so two concurrent retries can't both settle.
2. **Before settle:** for a replay, settlement is skipped and the original settlement is returned. The second signed transaction is never submitted.
3. **After settle:** the result is stored for 24h. Failed settlements release the key so the client can try again.

A key alone never unlocks content: a request without a valid payment from the same account still gets a 402. Requests without a key are charged each time, as in plain x402.

**Limits (PoC):** the store is in memory (lost on restart, single process). The final version moves it to Postgres, owned by Go, keyed by order/job id (CLAUDE.md §9). The unsubmitted second transaction stays valid for Hedera's validity window (≤180 s) and is held only by the gateway, which never submits it.

## Run it

### 1. Create two testnet accounts (manual, once)

1. Go to <https://portal.hedera.com>, sign in and choose **Testnet**.
2. Create account **A — seller** (receives payments). Write down its account id (`0.0.x`). Its key isn't needed by this PoC; keep it in your password manager.
3. Create account **B — buyer** (pays). Write down its account id and its **private key** (DER `302…` or hex; note whether it's ECDSA or ED25519).
4. The portal funds new testnet accounts. If B needs more, use the faucet at <https://portal.hedera.com/faucet>.
5. Only for USDC: associate both accounts with `0.0.429274` (B: `pnpm poc:associate`; A: from HashPack or the portal) and get testnet USDC from Circle's faucet.

### 2. Configure (keys stay on your machine)

```bash
cd services/x402-gateway
cp .env.example .env
# edit .env: X402_PAY_TO_ACCOUNT_ID = A, X402_BUYER_ACCOUNT_ID / X402_BUYER_PRIVATE_KEY / X402_BUYER_KEY_TYPE = B
```

`.env` is gitignored. Never paste the key in chat, issues, logs or commits.

### 3. Run

```bash
pnpm --filter @gangstapp/x402-gateway poc:supported     # facilitators (no keys)
pnpm --filter @gangstapp/x402-gateway dev               # terminal 1: gateway on :8402
pnpm --filter @gangstapp/x402-gateway poc:pay           # terminal 2: pay + Mirror Node check
pnpm --filter @gangstapp/x402-gateway poc:retry-check   # same key twice → one charge
pnpm --filter @gangstapp/x402-gateway poc:verify-tx <txId> --pay-to <A> --amount 1000000 --payer <B>
```

`poc:pay` exits non-zero unless the Mirror Node confirms `SUCCESS`, the exact amount to `payTo` in the right asset, and the debit from the buyer. Paste the HashScan link it prints into the Evidence table above.

**Outbound purchase:** `pnpm --filter @gangstapp/x402-gateway poc:pay --url <another team's x402 endpoint> --max-amount <cap>`. The client refuses to sign anything other than `hedera:testnet`, the chosen asset, or above the cap.

## Evidence captured so far

`pnpm poc:supported`, 2026-12-04:

```text
https://x402.org/facilitator:
  v2 exact hedera:testnet {"feePayer":"0.0.9185802"}
https://api.testnet.blocky402.com:
  v2 exact hedera:testnet {"feePayer":"0.0.7162784","assetTransferMethods":["cryptoTransfer","transferExecutor"],"executors":["0.0.11141171","0.0.11223704","0.0.11426068","0.0.11712913"]}
https://testnet.facilitator.launa.dev:
  v2 exact hedera:testnet {"feePayer":"0.0.9839454"}
```

Gateway against x402.org with a placeholder `payTo` (no payment made), decoded `PAYMENT-REQUIRED`:

```json
{
  "x402Version": 2,
  "accepts": [
    {
      "scheme": "exact",
      "network": "hedera:testnet",
      "amount": "1000000",
      "asset": "0.0.0",
      "payTo": "0.0.12345",
      "maxTimeoutSeconds": 60,
      "extra": { "feePayer": "0.0.9185802" }
    }
  ]
}
```

A malformed `Idempotency-Key` returns `400` before any facilitator call.

## Open issues

- **Real settlement not yet run.** It needs the two accounts above. Until then, nothing here proves an on-chain payment.
- **Facilitator dependency.** If x402.org is down, switch `X402_FACILITATOR_URL` to blocky402 or launa (both verified above). Their fee policies and limits aren't documented here yet.
- **Delivery after settlement.** The handler runs before settlement, so a failed settle returns 402 and the content isn't sent. If settlement succeeds but the response is lost, the client recovers it with the same key.
- **Go integration.** Receipts are logs/JSONL today. Next: the gateway posts receipts to the Go API, which writes `payments` and `ledger_entries` (revenue vs. capital) and owns the idempotency store.
- **Outbound provider.** We still need another team's service on `hedera:testnet` with a compatible asset for the "pay for an input" check.
