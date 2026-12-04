/** Hedera constants and helpers shared by the gateway and the PoC scripts. */

export const HEDERA_TESTNET = "hedera:testnet" as const;
export const HBAR_ASSET = "0.0.0";
export const TESTNET_USDC = "0.0.429274";
export const TESTNET_MIRROR_NODE_URL = "https://testnet.mirrornode.hedera.com";

const ENTITY_ID = /^0\.0\.\d+$/;

export function isEntityId(value: string): boolean {
  return ENTITY_ID.test(value);
}

/**
 * Converts an SDK transaction id (`0.0.123@1700000000.123456789`) to the
 * mirror node / HashScan form (`0.0.123-1700000000-123456789`). Already
 * converted ids are returned unchanged.
 */
export function toMirrorTransactionId(transactionId: string): string {
  const match = /^(0\.0\.\d+)@(\d+)\.(\d+)$/.exec(transactionId);
  if (!match) return transactionId;
  const [, account, seconds, nanos] = match;
  return `${account}-${seconds}-${nanos}`;
}

export function hashscanTransactionUrl(transactionId: string, network = "testnet"): string {
  return `https://hashscan.io/${network}/transaction/${toMirrorTransactionId(transactionId)}`;
}
