import type { Logger } from "../logger.js";

/**
 * Publishes the agent's ledger to an HCS topic (Hedera track extra point:
 * "revenue and cost ledger published on HCS").
 *
 * The Go API stays the authority on classification (ADR 0007). This loop
 * reads its public entries and writes one message per transaction to a topic
 * only the agent can write to (submit key = agent key). Messages are facts
 * at publish time: amounts, categories and counterparties, never secrets.
 *
 * - Its own HCS submissions are never published, so publishing cannot feed itself.
 * - The topic itself is the cursor: on start, the last message on the topic
 *   (read from the Mirror Node) says where to continue, so restarts or new
 *   machines do not repeat messages. If it can't be read, nothing is published.
 * - A daily message cap bounds what the agent spends on fees.
 */

/** One ledger entry as served by `GET /api/v1/agents/{account}/ledger`. */
export interface ApiLedgerEntry {
  transactionId: string;
  consensusTimestamp: string;
  consensusAt: string;
  leg: string;
  kind: string;
  category: string;
  amount: { tinybar: string };
  counterparty?: string;
  counterpartyIsTeam: boolean;
  txName?: string;
  /** Family agent account the entry belongs to (set when reading several ledgers). */
  agent?: string;
}

export interface LedgerMessage {
  /** Consensus time as `seconds.nanos`, the cursor. */
  timestamp: string;
  body: string;
}

/** Writes a message to the topic; returns the Hedera transaction id. */
export interface TopicSink {
  submit(message: string): Promise<string>;
}

export const HCS_SUBMIT_TX = "CONSENSUSSUBMITMESSAGE";
/** v2: one message per transaction, each leg names its agent (several agents per topic). */
export const SCHEMA = "gangstapp.ledger/2";
/** The ledger API serves at most 200 entries per page. */
const PAGE_SIZE = 200;
const MAX_PAGES = 25;

/** `seconds.nanos` → nanoseconds, comparable without float error. */
export function timestampNs(value: string): bigint {
  const [seconds = "0", nanos = ""] = value.split(".");
  return BigInt(seconds) * 1_000_000_000n + BigInt(nanos.padEnd(9, "0").slice(0, 9) || "0");
}

/**
 * Turns API entries into messages for transactions newer than `after`,
 * oldest first, one per transaction with all its legs.
 */
export function ledgerMessages(
  defaultAgent: string,
  entries: readonly ApiLedgerEntry[],
  after: string | undefined,
): LedgerMessage[] {
  const cutoff = after ? timestampNs(after) : -1n;
  const byTx = new Map<string, ApiLedgerEntry[]>();
  for (const entry of entries) {
    if (entry.txName === HCS_SUBMIT_TX) continue;
    if (timestampNs(entry.consensusTimestamp) <= cutoff) continue;
    const legs = byTx.get(entry.transactionId) ?? [];
    legs.push(entry);
    byTx.set(entry.transactionId, legs);
  }
  return [...byTx.values()]
    .map((legs) => {
      const first = legs[0] as ApiLedgerEntry;
      return {
        timestamp: first.consensusTimestamp,
        body: JSON.stringify({
          schema: SCHEMA,
          network: "hedera:testnet",
          tx: first.transactionId,
          ts: first.consensusTimestamp,
          at: first.consensusAt,
          legs: legs.map((l) => ({
            agent: l.agent ?? defaultAgent,
            leg: l.leg,
            kind: l.kind,
            category: l.category,
            tinybar: l.amount.tinybar,
            ...(l.counterparty ? { counterparty: l.counterparty } : {}),
            team: l.counterpartyIsTeam,
          })),
        }),
      };
    })
    .sort((a, b) => (timestampNs(a.timestamp) < timestampNs(b.timestamp) ? -1 : 1));
}

function isEntry(value: unknown): value is ApiLedgerEntry {
  const e = value as Partial<ApiLedgerEntry> | null;
  return (
    typeof e?.transactionId === "string" &&
    typeof e.consensusTimestamp === "string" &&
    /^\d+\.\d+$/.test(e.consensusTimestamp) &&
    typeof e.consensusAt === "string" &&
    typeof e.kind === "string" &&
    typeof e.category === "string" &&
    typeof e.amount?.tinybar === "string"
  );
}

/** Consensus time of the last ledger transaction already on the topic, if any. */
export type CursorSource = () => Promise<string | undefined>;

/** Reads the cursor from the newest message of the topic (Mirror Node). */
export function topicCursor(
  mirrorNodeUrl: string,
  topicId: string,
  fetchImpl: typeof fetch = fetch,
): CursorSource {
  return async () => {
    const response = await fetchImpl(
      `${mirrorNodeUrl}/api/v1/topics/${topicId}/messages?order=desc&limit=1`,
      { signal: AbortSignal.timeout(10_000) },
    );
    if (!response.ok) throw new Error(`mirror node answered ${response.status} for the topic`);
    const body = (await response.json()) as { messages?: { message?: unknown }[] };
    const raw = body.messages?.[0]?.message;
    if (typeof raw !== "string") return undefined;
    const parsed = JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as { ts?: unknown };
    if (typeof parsed.ts !== "string" || !/^\d+\.\d+$/.test(parsed.ts)) {
      throw new Error("last topic message has no ledger cursor");
    }
    return parsed.ts;
  };
}

export interface LedgerPublisherOptions {
  apiUrl: string;
  /** Ledgers to publish (one per family agent). */
  accounts: readonly string[];
  sink: TopicSink;
  logger: Logger;
  dailyLimit: number;
  cursor: CursorSource;
  /** Only publish transactions older than this, so every ledger has synced them (default 90 s). */
  settleMs?: number;
  /** When it returns true (agent paused), the pass publishes nothing. */
  isPaused?: () => boolean;
  fetch?: typeof fetch;
  now?: () => Date;
}

export class LedgerPublisher {
  private after: string | undefined;
  private loaded = false;
  private day = "";
  private sentToday = 0;
  private running: Promise<number> | undefined;

  constructor(private readonly options: LedgerPublisherOptions) {}

  /** Reads the cursor from the topic once; throws (nothing published) if it can't. */
  private async loadCursor() {
    if (this.loaded) return;
    this.after = await this.options.cursor();
    this.loaded = true;
  }

  private budgetLeft(): number {
    const today = (this.options.now?.() ?? new Date()).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.sentToday = 0;
    }
    return this.options.dailyLimit - this.sentToday;
  }

  /** Every account's ledger since the cursor, tagged with its account. */
  private async fetchEntries(): Promise<ApiLedgerEntry[]> {
    const all = await Promise.all(this.options.accounts.map((a) => this.fetchAccount(a)));
    const settled =
      (this.options.now?.() ?? new Date()).getTime() - (this.options.settleMs ?? 90_000);
    return all.flat().filter((e) => Date.parse(e.consensusAt) <= settled);
  }

  /** Pages back (newest first) until it reaches the cursor or the start of the ledger. */
  private async fetchAccount(account: string): Promise<ApiLedgerEntry[]> {
    const { apiUrl } = this.options;
    const cutoff = this.after ? timestampNs(this.after) : -1n;
    const entries: ApiLedgerEntry[] = [];
    let path: string | undefined = `/api/v1/agents/${account}/ledger?limit=${PAGE_SIZE}`;
    for (let page = 0; path && page < MAX_PAGES; page += 1) {
      const response = await (this.options.fetch ?? fetch)(`${apiUrl}${path}`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`ledger API answered ${response.status} for ${account}`);
      const body = (await response.json()) as { entries?: unknown; next?: unknown };
      if (!Array.isArray(body.entries)) throw new Error("ledger API returned no entries");
      const valid = body.entries.filter(isEntry).map((e) => ({ ...e, agent: account }));
      entries.push(...valid);
      const oldest = valid.at(-1);
      const reachedCursor =
        oldest !== undefined && timestampNs(oldest.consensusTimestamp) <= cutoff;
      path =
        !reachedCursor && typeof body.next === "string" && body.next.startsWith("/api/v1/")
          ? body.next
          : undefined;
    }
    return entries;
  }

  /** Publishes what is new; returns how many messages were sent. Never runs twice at once. */
  publishOnce(): Promise<number> {
    this.running ??= this.run().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async run(): Promise<number> {
    const { logger, sink, accounts } = this.options;
    if (this.options.isPaused?.()) return 0;
    await this.loadCursor();
    const messages = ledgerMessages(accounts[0] ?? "", await this.fetchEntries(), this.after);
    let sent = 0;
    for (const message of messages) {
      if (this.budgetLeft() <= 0) {
        logger.log("warn", "hcs ledger daily message cap reached", {
          pending: messages.length - sent,
        });
        break;
      }
      const transactionId = await sink.submit(message.body);
      this.sentToday += 1;
      sent += 1;
      this.after = message.timestamp;
      logger.log("info", "hcs ledger message published", {
        for: message.timestamp,
        transaction: transactionId,
      });
    }
    return sent;
  }

  /** Polls every `intervalMs`; errors are logged and retried on the next tick. */
  start(intervalMs: number): () => void {
    const tick = () => {
      this.publishOnce().catch((error: unknown) => {
        this.options.logger.log("warn", "hcs ledger publish failed", {
          error: error instanceof Error ? error.message : String(error),
        });
      });
    };
    tick();
    const timer = setInterval(tick, intervalMs);
    timer.unref();
    return () => {
      clearInterval(timer);
    };
  }
}
