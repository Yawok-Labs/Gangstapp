/**
 * Account health report: an on-chain view of a Hedera account's economy,
 * built only from public Mirror Node data (CLAUDE.md §4.3: no licensed data,
 * no inference). Sold by the Gangstapp agent over x402.
 *
 * It is an observation of transfers, not accounting: the chain cannot tell
 * revenue from funding, so the report says so instead of guessing.
 */

export const REPORT_KIND = "gangstapp.account-health";
export const REPORT_VERSION = 1;

/** Accounts up to 0.0.1000 are nodes and system accounts (fees, rewards). */
const SYSTEM_ACCOUNT_MAX = 1000;
const TOP_COUNTERPARTIES = 5;
const DAY_SECONDS = 86_400;
const MIN_RUNWAY_WINDOW_DAYS = 3;

export interface MirrorTx {
  transaction_id: string;
  consensus_timestamp: string;
  name: string;
  result: string;
  charged_tx_fee: number;
  transfers?: { account: string; amount: number }[];
  nft_transfers?: { receiver_account_id: string | null; sender_account_id: string | null }[];
}

export interface MirrorAccountInfo {
  account: string;
  created_timestamp?: string | null;
  balance: { balance: number; tokens?: { token_id: string; balance: number }[] };
}

export interface AccountData {
  info: MirrorAccountInfo;
  /** Newest first, as the Mirror Node returns them. */
  transactions: MirrorTx[];
  /** True when older transactions exist beyond the analysed window. */
  truncated: boolean;
}

export interface Counterparty {
  account: string;
  tinybar: string;
  transactions: number;
}

export interface Signal {
  level: "info" | "warn";
  code: string;
  message: string;
}

const isSystemAccount = (id: string) => {
  const match = /^0\.0\.(\d+)$/.exec(id);
  return match ? Number(match[1]) <= SYSTEM_ACCOUNT_MAX : false;
};

/** Account that pays a transaction's fee: the prefix of its transaction id. */
const payerOf = (transactionId: string) => /^(0\.0\.\d+)[-@]/.exec(transactionId)?.[1];

export function hbarString(tinybar: bigint): string {
  const negative = tinybar < 0n;
  const abs = negative ? -tinybar : tinybar;
  const whole = abs / 100_000_000n;
  const fraction = (abs % 100_000_000n).toString().padStart(8, "0").replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

const amount = (tinybar: bigint) => ({ tinybar: tinybar.toString(), hbar: hbarString(tinybar) });

function addTo(map: Map<string, { tinybar: bigint; transactions: number }>, id: string, v: bigint) {
  const entry = map.get(id) ?? { tinybar: 0n, transactions: 0 };
  entry.tinybar += v;
  entry.transactions += 1;
  map.set(id, entry);
}

function top(map: Map<string, { tinybar: bigint; transactions: number }>): Counterparty[] {
  return [...map.entries()]
    .sort((a, b) => (b[1].tinybar > a[1].tinybar ? 1 : b[1].tinybar < a[1].tinybar ? -1 : 0))
    .slice(0, TOP_COUNTERPARTIES)
    .map(([account, entry]) => ({
      account,
      tinybar: entry.tinybar.toString(),
      transactions: entry.transactions,
    }));
}

const seconds = (timestamp: string) => Number(timestamp.split(".")[0]);
const iso = (timestamp: string) => new Date(seconds(timestamp) * 1000).toISOString();

/** Pure: builds the report from Mirror Node data. Unit-tested with fixtures. */
export function buildAccountReport(
  data: AccountData,
  options: { network: string; mirrorNodeUrl: string; now?: Date },
) {
  const { info, transactions, truncated } = data;
  const account = info.account;
  let inflow = 0n;
  let outflow = 0n;
  let fees = 0n;
  let failed = 0;
  let nftIn = 0;
  let nftOut = 0;
  const byType: Record<string, number> = {};
  const payers = new Map<string, { tinybar: bigint; transactions: number }>();
  const payees = new Map<string, { tinybar: bigint; transactions: number }>();

  for (const tx of transactions) {
    byType[tx.name] = (byType[tx.name] ?? 0) + 1;
    if (tx.result !== "SUCCESS") failed++;

    const transfers = tx.transfers ?? [];
    const net = transfers
      .filter((t) => t.account === account)
      .reduce((sum, t) => sum + BigInt(t.amount), 0n);
    // The fee payer's transfer line includes the fee: separate it from the flow.
    const fee = payerOf(tx.transaction_id) === account ? BigInt(tx.charged_tx_fee) : 0n;
    fees += fee;
    const flow = net + fee;

    if (flow !== 0n) {
      // Counterparty = the largest non-system account moving the other way.
      const others = transfers.filter(
        (t) =>
          t.account !== account &&
          !isSystemAccount(t.account) &&
          (flow > 0n ? t.amount < 0 : t.amount > 0),
      );
      const counterparty = others.sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))[0];
      if (flow > 0n) {
        inflow += flow;
        if (counterparty) addTo(payers, counterparty.account, flow);
      } else {
        outflow += -flow;
        if (counterparty) addTo(payees, counterparty.account, -flow);
      }
    }

    for (const nft of tx.nft_transfers ?? []) {
      if (nft.receiver_account_id === account) nftIn++;
      if (nft.sender_account_id === account) nftOut++;
    }
  }

  const balance = BigInt(info.balance.balance);
  const newest = transactions[0]?.consensus_timestamp;
  const oldest = transactions.at(-1)?.consensus_timestamp;
  const spanDays =
    newest && oldest ? Math.max(1, (seconds(newest) - seconds(oldest)) / DAY_SECONDS) : 0;
  const burn = outflow + fees;
  const dailyBurn = spanDays > 0 ? Number(burn) / spanDays : 0;
  // A short window is dominated by one-off costs (account/token creation): no estimate.
  const runwayKnown = spanDays >= MIN_RUNWAY_WINDOW_DAYS && dailyBurn > 0;
  const runwayDays = runwayKnown ? Math.round((Number(balance) / dailyBurn) * 10) / 10 : null;
  const net = inflow - outflow - fees;

  const signals: Signal[] = [];
  if (transactions.length === 0) {
    signals.push({ level: "info", code: "no_activity", message: "No transactions found." });
  }
  if (inflow === 0n && transactions.length > 0) {
    signals.push({
      level: "warn",
      code: "no_income",
      message: "The account received no HBAR in the analysed window.",
    });
  }
  if (fees > 0n && fees > inflow) {
    signals.push({
      level: "warn",
      code: "fees_exceed_income",
      message: "Network fees paid exceed the HBAR received.",
    });
  }
  if (net < 0n) {
    signals.push({
      level: "warn",
      code: "net_outflow",
      message: "More HBAR left the account than came in.",
    });
  }
  if (transactions.length > 0 && runwayDays === null && dailyBurn > 0) {
    signals.push({
      level: "info",
      code: "runway_unknown",
      message: `Activity spans less than ${MIN_RUNWAY_WINDOW_DAYS} days: too short to estimate a runway.`,
    });
  }
  if (runwayDays !== null && runwayDays < 7) {
    signals.push({
      level: "warn",
      code: "short_runway",
      message: `At the observed spending rate the balance lasts about ${runwayDays} day(s).`,
    });
  }
  if (failed > 0) {
    signals.push({
      level: "warn",
      code: "failed_transactions",
      message: `${failed} transaction(s) failed; their fees were still charged.`,
    });
  }

  return {
    kind: REPORT_KIND,
    version: REPORT_VERSION,
    account,
    network: options.network,
    generatedAt: (options.now ?? new Date()).toISOString(),
    source: {
      provider: "Hedera Mirror Node (public data)",
      mirrorNode: options.mirrorNodeUrl,
      transactionsAnalysed: transactions.length,
      truncated,
      from: oldest ? iso(oldest) : null,
      to: newest ? iso(newest) : null,
    },
    balance: {
      ...amount(balance),
      tokenTypesHeld: (info.balance.tokens ?? []).filter((t) => t.balance > 0).length,
    },
    hbar: {
      received: amount(inflow),
      sent: amount(outflow),
      feesPaid: amount(fees),
      net: amount(net),
    },
    activity: {
      transactions: transactions.length,
      failed,
      byType,
      nftsReceived: nftIn,
      nftsSent: nftOut,
      dailyBurnTinybar: Math.round(dailyBurn).toString(),
      runwayDays,
    },
    counterparties: { topPayers: top(payers), topPayees: top(payees) },
    signals,
    caveats: [
      "Observed transfers, not accounting: the chain cannot tell revenue from funding or transfers between your own accounts.",
      "Fees are counted when this account paid them (x402 facilitators usually pay the fee of the payment transaction).",
      "HBAR only in totals; HTS token amounts are not converted or summed. NFT counts include mints.",
      truncated
        ? "Only the most recent transactions were analysed (see source.from)."
        : "All transactions of the account were analysed.",
    ],
  };
}

export type AccountReport = ReturnType<typeof buildAccountReport>;

/** Reads what the report needs from the Mirror Node. */
export interface AccountDataSource {
  /** `undefined` when the account does not exist. */
  load(accountId: string): Promise<AccountData | undefined>;
  exists(accountId: string): Promise<boolean>;
}

export function mirrorAccountDataSource(
  baseUrl: string,
  options: { maxTransactions?: number; fetch?: typeof fetch } = {},
): AccountDataSource {
  const base = baseUrl.replace(/\/$/, "");
  const max = options.maxTransactions ?? 300;
  const doFetch = options.fetch ?? fetch;
  const get = async <T>(path: string): Promise<T | undefined> => {
    const response = await doFetch(`${base}${path}`, { signal: AbortSignal.timeout(10_000) });
    if (response.status === 404) return undefined;
    if (!response.ok) throw new Error(`mirror node responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  };

  return {
    async exists(accountId) {
      const info = await get<MirrorAccountInfo>(`/api/v1/accounts/${accountId}?transactions=false`);
      return info !== undefined;
    },

    async load(accountId) {
      const info = await get<MirrorAccountInfo>(`/api/v1/accounts/${accountId}?transactions=false`);
      if (!info) return undefined;
      const transactions: MirrorTx[] = [];
      let path: string | null = `/api/v1/transactions?account.id=${accountId}&limit=100&order=desc`;
      while (path && transactions.length < max) {
        const page: { transactions: MirrorTx[]; links: { next: string | null } } | undefined =
          await get(path);
        if (!page) break;
        transactions.push(...page.transactions);
        path = page.links.next;
      }
      return {
        info,
        transactions: transactions.slice(0, max),
        truncated: Boolean(path) || transactions.length > max,
      };
    },
  };
}
