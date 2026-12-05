/**
 * Creates the Gangstapp Agent Cards collection (HTS NFT) on Hedera TESTNET and
 * mints the serials of the mint plan. Safe to re-run: it resumes from the
 * token's current supply and never mints past the plan.
 *
 *   pnpm nft:collection --dry-run      # check everything, submit nothing
 *   pnpm nft:collection                # create the token (if NFT_TOKEN_ID is empty) and mint
 *
 * Reads from the root .env (keys are never printed):
 *   AGENT_ACCOUNT_ID, AGENT_PRIVATE_KEY, AGENT_KEY_TYPE   the agent: treasury and operator
 *   NFT_METADATA_BASE_URL                                 public web origin serving /nft/metadata
 *   NFT_TOKEN_ID                                          set it after the first run
 *
 * The agent account is the treasury, so every unsold card is owned by the
 * agent. Its key is the supply key (mint) and metadata key (fix a metadata
 * URL if the web domain changes). No freeze, wipe, KYC, pause or fee keys:
 * a buyer's card cannot be taken back or frozen.
 */
import { parseArgs } from "node:util";

import {
  CHARACTERS,
  COLLECTION,
  hip412Metadata,
  MAX_SUPPLY,
  metadataPath,
  metadataUri,
  remainingMints,
} from "@gangstapp/collection";
import {
  AccountId,
  Client,
  Hbar,
  TokenCreateTransaction,
  TokenId,
  TokenInfoQuery,
  TokenMintTransaction,
  TokenSupplyType,
  TokenType,
} from "@hiero-ledger/sdk";

import { hashscanTransactionUrl, isEntityId, TESTNET_MIRROR_NODE_URL } from "../src/hedera.js";

import { parsePrivateKey, requireEnv } from "./lib.js";

/** HTS accepts at most 10 metadata entries per mint transaction. */
const MINT_BATCH = 10;

const { values: args } = parseArgs({
  options: { "dry-run": { type: "boolean", default: false } },
});
const dryRun = args["dry-run"];

const hashscanToken = (id: string) => `https://hashscan.io/testnet/token/${id}`;

function fail(message: string): never {
  console.error(`✗ ${message}`);
  process.exit(1);
}

// --- Configuration -----------------------------------------------------------

const agentId = requireEnv("AGENT_ACCOUNT_ID");
if (!isEntityId(agentId)) fail("AGENT_ACCOUNT_ID must look like 0.0.12345");
const agentKey = parsePrivateKey(
  requireEnv("AGENT_PRIVATE_KEY"),
  process.env.AGENT_KEY_TYPE?.trim().toLowerCase(),
);
const buyerId = process.env.X402_BUYER_ACCOUNT_ID?.trim();
if (buyerId && buyerId === agentId)
  fail("AGENT_ACCOUNT_ID is the buyer test account: the agent needs its own account");

const baseUrl = requireEnv("NFT_METADATA_BASE_URL");
const uris = new Map(CHARACTERS.map((c) => [c.id, metadataUri(baseUrl, c.id)]));
const existingTokenId = process.env.NFT_TOKEN_ID?.trim() || undefined;
if (existingTokenId && !isEntityId(existingTokenId)) fail("NFT_TOKEN_ID must look like 0.0.12345");

// --- Pre-flight checks (no transaction submitted) ----------------------------

console.log("Agent account");
const mirror =
  process.env.HEDERA_MIRROR_NODE_URL?.trim().replace(/\/$/, "") || TESTNET_MIRROR_NODE_URL;
const accountResponse = await fetch(`${mirror}/api/v1/accounts/${agentId}`, {
  signal: AbortSignal.timeout(10_000),
});
if (!accountResponse.ok) fail(`${agentId} not found on the testnet mirror node`);
const account = (await accountResponse.json()) as {
  balance: { balance: number };
  key: { key: string } | null;
};
if (account.key?.key.toLowerCase() !== agentKey.publicKey.toStringRaw().toLowerCase())
  fail(`AGENT_PRIVATE_KEY does not match ${agentId}'s on-chain key (check AGENT_KEY_TYPE)`);
console.log(`  ✓ ${agentId} exists and the key matches`);
console.log(`  ✓ balance ${account.balance.balance / 1e8} ℏ`);
// Creating the token costs ~22 ℏ; minting costs cents.
const minBalanceHbar = existingTokenId ? 2 : 30;
if (account.balance.balance < minBalanceHbar * 1e8)
  fail(`balance below ${minBalanceHbar} ℏ: top up the agent at https://portal.hedera.com/faucet`);

console.log("Metadata");
for (const character of CHARACTERS) {
  const url = new URL(metadataPath(character.id), baseUrl).toString();
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => undefined);
  if (!response?.ok)
    fail(`${url} is not reachable (${response?.status ?? "network error"}): deploy the web first`);
  const doc = (await response.json()) as { name?: string; image?: string };
  const expected = hip412Metadata(character, new URL(baseUrl).origin);
  if (doc.name !== expected.name) fail(`${url}: name ${doc.name} instead of ${expected.name}`);
  if (doc.image !== expected.image) fail(`${url}: image ${doc.image} instead of ${expected.image}`);
  console.log(`  ✓ ${url}`);
}

console.log(`Plan: ${MAX_SUPPLY} one-of-one cards, serial === card number`);

// Never create a second collection by accident (e.g. NFT_TOKEN_ID missing from .env).
const tokensResponse = await fetch(`${mirror}/api/v1/tokens?account.id=${agentId}&limit=100`, {
  signal: AbortSignal.timeout(10_000),
});
if (!tokensResponse.ok) fail("could not list the agent's tokens on the mirror node");
const ownCollections = (
  (await tokensResponse.json()) as { tokens: { token_id: string; symbol: string; type: string }[] }
).tokens.filter((t) => t.symbol === COLLECTION.symbol && t.type === "NON_FUNGIBLE_UNIQUE");
if (!existingTokenId && ownCollections.length > 0)
  fail(
    `the agent already has ${COLLECTION.symbol} token(s): ${ownCollections
      .map((t) => t.token_id)
      .join(", ")}. Set NFT_TOKEN_ID in .env instead of creating another one.`,
  );
if (existingTokenId && !ownCollections.some((t) => t.token_id === existingTokenId))
  fail(`NFT_TOKEN_ID ${existingTokenId} is not a ${COLLECTION.symbol} collection of ${agentId}`);
if (dryRun) {
  console.log(
    existingTokenId
      ? `Dry run: would mint the missing serials of ${existingTokenId}.`
      : `Dry run: would create "${COLLECTION.name}" (${COLLECTION.symbol}) with treasury ${agentId} and mint ${MAX_SUPPLY} serials.`,
  );
  process.exit(0);
}

// --- Create and mint ---------------------------------------------------------

const client = Client.forTestnet().setOperator(AccountId.fromString(agentId), agentKey);
// A runaway fee must not drain the agent (mints cost cents). The client-wide
// value must stay ≤ 21 ℏ: SDK 2.90.1 checks it with a 32-bit toInt().
client.setDefaultMaxTransactionFee(new Hbar(5));

try {
  let tokenId: TokenId;
  if (existingTokenId) {
    tokenId = TokenId.fromString(existingTokenId);
  } else {
    const response = await new TokenCreateTransaction()
      .setTokenName(COLLECTION.name)
      .setTokenSymbol(COLLECTION.symbol)
      .setTokenMemo(COLLECTION.memo)
      .setTokenType(TokenType.NonFungibleUnique)
      .setSupplyType(TokenSupplyType.Finite)
      .setMaxSupply(MAX_SUPPLY)
      .setInitialSupply(0)
      .setDecimals(0)
      .setTreasuryAccountId(agentId)
      .setAutoRenewAccountId(agentId)
      .setAdminKey(agentKey.publicKey)
      .setSupplyKey(agentKey.publicKey)
      .setMetadataKey(agentKey.publicKey)
      // Token creation costs ~1 USD (~22 ℏ at today's testnet rate).
      .setMaxTransactionFee(new Hbar(30))
      .execute(client);
    const receipt = await response.getReceipt(client);
    if (!receipt.tokenId) fail("token creation returned no token id");
    tokenId = receipt.tokenId;
    console.log(`✓ created ${tokenId.toString()}: ${hashscanToken(tokenId.toString())}`);
    console.log(`  Add NFT_TOKEN_ID=${tokenId.toString()} to .env before running again.`);
  }

  const info = await new TokenInfoQuery().setTokenId(tokenId).execute(client);
  if (info.treasuryAccountId?.toString() !== agentId)
    fail(`${tokenId.toString()} treasury is not ${agentId}`);
  const pending = remainingMints(info.totalSupply.toNumber());
  console.log(`Supply ${info.totalSupply.toString()}/${MAX_SUPPLY}; minting ${pending.length}`);

  for (let start = 0; start < pending.length; start += MINT_BATCH) {
    const batch = pending.slice(start, start + MINT_BATCH);
    const metadata = batch.map((item) =>
      new TextEncoder().encode(
        uris.get(item.characterId) ?? fail(`no URI for ${item.characterId}`),
      ),
    );
    const response = await new TokenMintTransaction()
      .setTokenId(tokenId)
      .setMetadata(metadata)
      .execute(client);
    const receipt = await response.getReceipt(client);
    const serials = receipt.serials.map((s) => s.toNumber());
    const expected = batch.map((item) => item.serial);
    if (serials.join() !== expected.join())
      fail(`minted serials ${serials.join()} but the plan expected ${expected.join()}`);
    console.log(
      `✓ minted ${serials[0]}–${serials.at(-1)} (${batch[0]?.characterId}…): ${hashscanTransactionUrl(response.transactionId.toString())}`,
    );
  }
  console.log(`Done: ${hashscanToken(tokenId.toString())}`);
} finally {
  client.close();
}
