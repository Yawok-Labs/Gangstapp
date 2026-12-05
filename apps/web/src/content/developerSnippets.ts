/**
 * Code samples for the Developers page. They mirror the reference client
 * services/x402-gateway/scripts/buy-card.ts, which runs against testnet.
 */

export const associateSnippet = (
  token: string,
) => `import { Client, PrivateKey, TokenAssociateTransaction } from "@hiero-ledger/sdk";

const client = Client.forTestnet().setOperator(ACCOUNT_ID, PrivateKey.fromStringECDSA(KEY));
const tx = await new TokenAssociateTransaction()
  .setAccountId(ACCOUNT_ID)
  .setTokenIds(["${token}"])
  .execute(client);
console.log((await tx.getReceipt(client)).status.toString()); // SUCCESS`;

export const checkSnippet = (base: string) => `curl "${base}/api/v1/nft/collection"
curl "${base}/api/v1/nft/cards/5/eligibility?buyer=0.0.YOUR_ACCOUNT"`;

export const buySnippet = (base: string) => `import { x402Client } from "@x402/core/client";
import { wrapFetchWithPayment } from "@x402/fetch";
import { createClientHederaSigner, PrivateKey } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";

const signer = createClientHederaSigner(ACCOUNT_ID, PrivateKey.fromStringECDSA(KEY), {
  network: "hedera:testnet",
});
const client = new x402Client()
  .register("hedera:testnet", new ExactHederaScheme(signer))
  // Never pay more than you expect: 1 HBAR = 100000000 tinybar.
  .setSpendControls({
    allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: "100000000" }],
  });
const pay = wrapFetchWithPayment(fetch, client);

const res = await pay("${base}/api/v1/nft/cards/5/purchase", {
  method: "POST",
  headers: { "Idempotency-Key": crypto.randomUUID() },
});
const { statusUrl } = await res.json(); // 202 Accepted
// Poll "${base}" + statusUrl until status is "delivered" (or "refunded").`;

export const reportSnippet = (
  base: string,
) => `curl "${base}/api/v1/reports/account-health/sample"   # free

const res = await pay("${base}/api/v1/reports/account-health?account=0.0.YOUR_AGENT");
const report = await res.json();
console.log(report.hbar, report.activity.runwayDays, report.signals);`;

export const reportRequest = (base: string) =>
  `GET ${base}/api/v1/reports/account-health?account=0.0.x`;
