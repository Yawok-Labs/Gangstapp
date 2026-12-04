import { HBAR_ASSET, toMirrorTransactionId } from "./hedera.js";

/**
 * Independent check of a settled payment against the Hedera Mirror Node.
 * The facilitator's word is not enough for the ledger: we confirm the result,
 * recipient, asset and amount on-chain (CLAUDE.md §9 PoC C).
 */

export interface MirrorTransfer {
  account: string;
  amount: number;
}

export interface MirrorTokenTransfer extends MirrorTransfer {
  token_id: string;
}

export interface MirrorTransaction {
  transaction_id: string;
  consensus_timestamp: string;
  result: string;
  name: string;
  transfers?: MirrorTransfer[];
  token_transfers?: MirrorTokenTransfer[];
}

export interface TransferExpectation {
  payTo: string;
  asset: string;
  /** Smallest unit, as a decimal string. */
  amount: string;
  /** When given, the payer must be debited at least `amount`. */
  payer?: string;
}

export interface TransferCheck {
  ok: boolean;
  problems: string[];
  transaction: MirrorTransaction;
}

function netFor(transaction: MirrorTransaction, account: string, asset: string): bigint {
  const entries =
    asset === HBAR_ASSET
      ? (transaction.transfers ?? [])
      : (transaction.token_transfers ?? []).filter((t) => t.token_id === asset);
  return entries
    .filter((t) => t.account === account)
    .reduce((sum, t) => sum + BigInt(t.amount), 0n);
}

/** Pure check, unit-tested with recorded mirror responses. */
export function checkTransfer(
  transaction: MirrorTransaction,
  expected: TransferExpectation,
): TransferCheck {
  const problems: string[] = [];
  const amount = BigInt(expected.amount);

  if (transaction.result !== "SUCCESS")
    problems.push(`result is ${transaction.result}, expected SUCCESS`);
  if (transaction.name !== "CRYPTOTRANSFER")
    problems.push(`transaction type is ${transaction.name}, expected CRYPTOTRANSFER`);

  const received = netFor(transaction, expected.payTo, expected.asset);
  if (received !== amount) {
    problems.push(
      `payTo ${expected.payTo} received ${received} of ${expected.asset}, expected ${amount}`,
    );
  }

  if (expected.payer) {
    const paid = -netFor(transaction, expected.payer, expected.asset);
    if (paid < amount)
      problems.push(
        `payer ${expected.payer} was debited ${paid} of ${expected.asset}, expected at least ${amount}`,
      );
  }

  return { ok: problems.length === 0, problems, transaction };
}

export interface MirrorClientOptions {
  baseUrl: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** Fetches a transaction, retrying while the mirror node has not ingested it yet. */
export async function fetchMirrorTransaction(
  transactionId: string,
  { baseUrl, fetch: doFetch = fetch, timeoutMs = 20_000 }: MirrorClientOptions,
  pollMs = 1_000,
): Promise<MirrorTransaction> {
  const url = `${baseUrl.replace(/\/$/, "")}/api/v1/transactions/${encodeURIComponent(toMirrorTransactionId(transactionId))}`;
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    const response = await doFetch(url, {
      signal: AbortSignal.timeout(Math.max(1_000, deadline - Date.now())),
    });
    if (response.ok) {
      const body = (await response.json()) as { transactions?: MirrorTransaction[] };
      const [first] = body.transactions ?? [];
      if (first) return first;
    } else if (response.status !== 404) {
      throw new Error(`mirror node responded ${response.status} for ${transactionId}`);
    }
    if (Date.now() + pollMs > deadline)
      throw new Error(
        `transaction ${transactionId} not found on the mirror node within ${timeoutMs}ms`,
      );
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}
