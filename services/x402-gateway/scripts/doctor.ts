/**
 * Checks the local PoC setup without printing secrets: gateway config,
 * buyer key ↔ account match (public key compared with the Mirror Node),
 * balances, token association and facilitator support.
 *
 *   pnpm poc:doctor
 */
import { HTTPFacilitatorClient } from "@x402/core/server";

import { type GatewayConfig, loadConfig } from "../src/config.js";
import { HBAR_ASSET, HEDERA_TESTNET } from "../src/hedera.js";

import { parsePrivateKey } from "./lib.js";

interface MirrorAccount {
  account: string;
  balance: { balance: number; tokens: { token_id: string; balance: number }[] };
  key: { _type: string; key: string } | null;
}

const failures: string[] = [];
const ok = (message: string) => {
  console.log(`  ✓ ${message}`);
};
const fail = (message: string) => {
  failures.push(message);
  console.log(`  ✗ ${message}`);
};

async function account(mirror: string, id: string): Promise<MirrorAccount | undefined> {
  const response = await fetch(`${mirror}/api/v1/accounts/${id}`, {
    signal: AbortSignal.timeout(10_000),
  });
  return response.ok ? ((await response.json()) as MirrorAccount) : undefined;
}

function associated(acc: MirrorAccount, token: string): boolean {
  return acc.balance.tokens.some((t) => t.token_id === token);
}

console.log("Gateway config");
let config: GatewayConfig | undefined;
try {
  config = loadConfig(process.env);
  ok(
    `network ${config.network}, payTo ${config.payTo}, price ${config.price.amount} of ${config.price.asset}`,
  );
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}

console.log("Facilitator");
if (config) {
  try {
    const supported = await new HTTPFacilitatorClient({
      url: config.facilitatorUrl,
    }).getSupported();
    if (supported.kinds.some((k) => k.scheme === "exact" && k.network === HEDERA_TESTNET))
      ok(`${config.facilitatorUrl} supports exact on ${HEDERA_TESTNET}`);
    else fail(`${config.facilitatorUrl} does not advertise exact on ${HEDERA_TESTNET}`);
  } catch (error) {
    fail(
      `${config.facilitatorUrl} unreachable: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

console.log("Buyer");
const buyerId = process.env.X402_BUYER_ACCOUNT_ID?.trim();
const rawKey = process.env.X402_BUYER_PRIVATE_KEY?.trim();
const mirror = (config?.mirrorNodeUrl ?? "https://testnet.mirrornode.hedera.com").replace(
  /\/$/,
  "",
);
const asset = config?.price.asset ?? HBAR_ASSET;

if (!buyerId || !/^0\.0\.\d+$/.test(buyerId))
  fail("X402_BUYER_ACCOUNT_ID missing or not like 0.0.12345");
else if (config && buyerId === config.payTo)
  fail("buyer and payTo are the same account: use two different accounts");
if (!rawKey) fail("X402_BUYER_PRIVATE_KEY missing");

if (buyerId && rawKey) {
  let publicKey: string | undefined;
  try {
    publicKey = parsePrivateKey(
      rawKey,
      process.env.X402_BUYER_KEY_TYPE?.trim().toLowerCase(),
    ).publicKey.toStringRaw();
    ok("private key parses");
  } catch {
    fail(
      "private key does not parse: check X402_BUYER_KEY_TYPE (ecdsa | ed25519) or use the DER form (302…)",
    );
  }

  const buyer = await account(mirror, buyerId);
  if (!buyer) fail(`buyer ${buyerId} not found on testnet mirror node`);
  else {
    ok(`buyer ${buyerId} exists on testnet`);
    if (publicKey && buyer.key?.key.toLowerCase() === publicKey.toLowerCase())
      ok("private key matches the account's on-chain key");
    else if (publicKey)
      fail(
        `private key does NOT match ${buyerId}'s on-chain key (${buyer.key?._type ?? "none"}); check account id and key type`,
      );

    const hbar = buyer.balance.balance;
    if (hbar >= 100_000_000) ok(`HBAR balance ${hbar / 1e8} ℏ`);
    else fail(`HBAR balance ${hbar / 1e8} ℏ is low: top up at https://portal.hedera.com/faucet`);

    if (config && asset !== HBAR_ASSET) {
      if (!associated(buyer, asset))
        fail(`buyer not associated with ${asset}: run pnpm poc:associate --token ${asset}`);
      else {
        const balance = buyer.balance.tokens.find((t) => t.token_id === asset)?.balance ?? 0;
        if (BigInt(balance) >= BigInt(config.price.amount))
          ok(`${asset} balance ${balance} covers the price`);
        else fail(`${asset} balance ${balance} is below the price ${config.price.amount}`);
      }
    }
  }
}

console.log("Seller (payTo)");
if (config) {
  const seller = await account(mirror, config.payTo);
  if (!seller) fail(`payTo ${config.payTo} not found on testnet mirror node`);
  else {
    ok(`payTo ${config.payTo} exists on testnet`);
    if (asset !== HBAR_ASSET && !associated(seller, asset))
      fail(`payTo not associated with ${asset}: associate it from the portal or HashPack`);
  }
}

console.log(
  failures.length
    ? "\nNOT READY — fix the ✗ items above."
    : "\nREADY — run `pnpm dev` and then `pnpm poc:pay`.",
);
process.exit(failures.length ? 1 : 0);
