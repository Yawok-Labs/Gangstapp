import { appendFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

import type { PaymentPayload, SettleResponse } from "@x402/core/types";
import type { x402ResourceServer } from "@x402/core/server";
import {
  declarePaymentIdentifierExtension,
  extractPaymentIdentifier,
  PAYMENT_IDENTIFIER,
} from "@x402/extensions/payment-identifier";

import type { Logger } from "./logger.js";

/**
 * Retry safety for paid requests.
 *
 * A client that lost a response retries with the same `Idempotency-Key` and a
 * *fresh* payment. Without this, the gateway would settle the second payment
 * and charge twice. Flow, using x402 server hooks:
 *
 * 1. after verify  — the facilitator has proven the signature and the payer.
 *    If the key already completed for that same payer, skip the handler and
 *    return the stored body. A different payer gets a conflict; a key that is
 *    still in flight is rejected so concurrent retries cannot both settle.
 * 2. before settle — for a replay, skip settlement and return the stored
 *    settlement, so the new payment is never submitted.
 * 3. after settle  — store the result for future retries.
 *
 * Keys are bound to the verified payer: knowing a key is not enough to get
 * paid content without a valid payment from the same account.
 *
 * The key comes from the `Idempotency-Key` header or, for clients that follow
 * the x402 `payment-identifier` extension, from the id inside the signed
 * payment payload. Every paid route declares that extension in its 402, so a
 * buyer can see retry safety before paying.
 */

/** x402 `extensions` for every paid route: advertises retry safety (id optional). */
export const RETRY_SAFE_EXTENSIONS = {
  [PAYMENT_IDENTIFIER]: declarePaymentIdentifierExtension(false),
};

export const IDEMPOTENCY_HEADER = "idempotency-key";
const KEY_PATTERN = /^[A-Za-z0-9._:-]{8,128}$/;

export interface CompletedEntry {
  state: "completed";
  payer: string;
  settlement: SettleResponse;
  contentType: string;
  body: string;
  expiresAt: number;
}

export interface InFlightEntry {
  state: "in_flight";
  payer: string;
  expiresAt: number;
}

export type IdempotencyEntry = CompletedEntry | InFlightEntry;

/** Storage contract. Async so a Postgres-backed store (owned by Go) can replace it. */
export interface IdempotencyStore {
  get(id: string): Promise<IdempotencyEntry | undefined>;
  /** Atomically marks `id` in flight. Returns false if an unexpired entry exists. */
  begin(id: string, payer: string): Promise<boolean>;
  complete(id: string, entry: Omit<CompletedEntry, "state" | "expiresAt">): Promise<void>;
  /** Drops an in-flight marker after a failed or cancelled settlement. */
  release(id: string): Promise<void>;
}

export interface MemoryStoreOptions {
  /** How long completed results are replayable. Default 24h. */
  completedTtlMs?: number;
  /** In-flight markers outlive Hedera's 180s max transaction validity. */
  inFlightTtlMs?: number;
  now?: () => number;
}

/** Single-process store. State is lost on restart (see FileIdempotencyStore). */
export class MemoryIdempotencyStore implements IdempotencyStore {
  protected readonly entries = new Map<string, IdempotencyEntry>();
  private readonly completedTtlMs: number;
  private readonly inFlightTtlMs: number;
  protected readonly now: () => number;

  constructor(options: MemoryStoreOptions = {}) {
    this.completedTtlMs = options.completedTtlMs ?? 24 * 60 * 60 * 1000;
    this.inFlightTtlMs = options.inFlightTtlMs ?? 180_000;
    this.now = options.now ?? Date.now;
  }

  async get(id: string): Promise<IdempotencyEntry | undefined> {
    const entry = this.entries.get(id);
    if (entry && entry.expiresAt <= this.now()) {
      this.entries.delete(id);
      return undefined;
    }
    return entry;
  }

  async begin(id: string, payer: string): Promise<boolean> {
    if (await this.get(id)) return false;
    this.entries.set(id, { state: "in_flight", payer, expiresAt: this.now() + this.inFlightTtlMs });
    return true;
  }

  async complete(id: string, entry: Omit<CompletedEntry, "state" | "expiresAt">): Promise<void> {
    this.entries.set(id, {
      ...entry,
      state: "completed",
      expiresAt: this.now() + this.completedTtlMs,
    });
  }

  async release(id: string): Promise<void> {
    if (this.entries.get(id)?.state === "in_flight") this.entries.delete(id);
  }
}

/**
 * Memory store whose completed results survive a restart: each one is appended
 * to a JSON-lines file (the gateway's volume) and reloaded at startup, dropping
 * expired lines. In-flight markers stay in memory: a restart mid-settlement
 * forgets them, which is the same window a crash would leave anyway.
 */
export class FileIdempotencyStore extends MemoryIdempotencyStore {
  constructor(
    private readonly file: string,
    options: MemoryStoreOptions = {},
  ) {
    super(options);
    if (!existsSync(file)) return;
    for (const line of readFileSync(file, "utf8").split("\n")) {
      if (!line.trim()) continue;
      try {
        const { id, entry } = JSON.parse(line) as { id: string; entry: IdempotencyEntry };
        if (entry.state === "completed" && entry.expiresAt > this.now()) {
          this.entries.set(id, entry);
        }
      } catch {
        // A torn last line (crash mid-write) is skipped; earlier lines are intact.
      }
    }
    // Compact: rewrite only live entries, atomically.
    const live = [...this.entries].map(([id, entry]) => JSON.stringify({ id, entry }));
    writeFileSync(`${file}.tmp`, live.length ? `${live.join("\n")}\n` : "", "utf8");
    renameSync(`${file}.tmp`, file);
  }

  override async complete(
    id: string,
    entry: Omit<CompletedEntry, "state" | "expiresAt">,
  ): Promise<void> {
    await super.complete(id, entry);
    appendFileSync(this.file, `${JSON.stringify({ id, entry: this.entries.get(id) })}\n`, "utf8");
  }
}

interface HttpTransport {
  request?: {
    adapter?: { getHeader(name: string): string | undefined };
    method?: string;
    path?: string;
    routePattern?: string;
  };
  responseBody?: Uint8Array;
  responseHeaders?: Record<string, string>;
}

function transportOf(context: { transportContext?: unknown }): HttpTransport | undefined {
  const transport = context.transportContext;
  return transport && typeof transport === "object" ? transport : undefined;
}

/** Method and path of the request behind an x402 hook context (HTTP transport only). */
export function requestRoute(context: {
  transportContext?: unknown;
}): { method: string; path: string } | undefined {
  const request = transportOf(context)?.request;
  return request?.path ? { method: request.method ?? "", path: request.path } : undefined;
}

/** Reads a request header from an x402 hook context (HTTP transport only). */
export function requestHeader(
  context: { transportContext?: unknown },
  name: string,
): string | undefined {
  return transportOf(context)?.request?.adapter?.getHeader(name)?.trim() || undefined;
}

/** Client key: the Idempotency-Key header, else the x402 payment-identifier id. */
function clientKey(context: {
  transportContext?: unknown;
  paymentPayload?: unknown;
}): string | undefined {
  const header = requestHeader(context, IDEMPOTENCY_HEADER);
  if (header) return header;
  const payload = context.paymentPayload as PaymentPayload | undefined;
  return (payload && extractPaymentIdentifier(payload)) || undefined;
}

/** Store id for the request, or undefined when it carries no idempotency key. */
export function idempotencyId(context: {
  transportContext?: unknown;
  paymentPayload?: unknown;
}): string | undefined {
  const key = clientKey(context);
  if (!key) return undefined;
  const request = transportOf(context)?.request;
  // The concrete path, not the route pattern: x402 passes `routePattern` to
  // verify hooks but not to settle hooks, so a pattern would give two ids.
  return `${request?.method ?? ""} ${request?.path ?? ""}\n${key}`;
}

export function isValidIdempotencyKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

function headerValue(
  headers: Record<string, string> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const match = Object.keys(headers).find((key) => key.toLowerCase() === name);
  return match ? headers[match] : undefined;
}

function storedBody(entry: CompletedEntry): unknown {
  if (!entry.contentType.includes("json")) return entry.body;
  try {
    return JSON.parse(entry.body) as unknown;
  } catch {
    return entry.body;
  }
}

/** Ids of settlements that were replays, so receipts are not recorded twice. */
export type ReplayTracker = Set<string>;

export function registerIdempotency(
  server: x402ResourceServer,
  store: IdempotencyStore,
  logger: Logger,
): ReplayTracker {
  const replays: ReplayTracker = new Set();

  server.onAfterVerify(async (context) => {
    const id = idempotencyId(context);
    if (!id) return;

    const payer = context.result.payer;
    if (!payer) {
      return {
        abort: true,
        reason: "idempotency_payer_unknown",
        message: "facilitator did not report the payer",
      };
    }

    const entry = await store.get(id);
    if (entry?.state === "completed") {
      if (entry.payer !== payer) {
        return {
          abort: true,
          reason: "idempotency_key_conflict",
          message: "idempotency key belongs to another payer",
        };
      }
      logger.log("info", "idempotent replay", { payer });
      return {
        skipHandler: true,
        response: { contentType: entry.contentType, body: storedBody(entry) },
      };
    }
    if (entry?.state === "in_flight" || !(await store.begin(id, payer))) {
      return {
        abort: true,
        reason: "idempotency_key_in_flight",
        message: "a request with this key is still being processed",
      };
    }
    return undefined;
  });

  server.onBeforeSettle(async (context) => {
    const id = idempotencyId(context);
    if (!id) return;
    const entry = await store.get(id);
    if (entry?.state !== "completed") return;
    // Replay: never submit the new payment; answer with the original settlement.
    replays.add(entry.settlement.transaction);
    return { skip: true, result: entry.settlement };
  });

  server.onAfterSettle(async (context) => {
    const id = idempotencyId(context);
    if (!id || !context.result.success) return;
    const existing = await store.get(id);
    if (existing?.state === "completed") return;

    const transport = transportOf(context);
    await store.complete(id, {
      payer: context.result.payer ?? existing?.payer ?? "",
      settlement: structuredClone(context.result),
      contentType: headerValue(transport?.responseHeaders, "content-type") ?? "application/json",
      body: transport?.responseBody ? Buffer.from(transport.responseBody).toString("utf8") : "",
    });
  });

  const release = async (context: { transportContext?: unknown }) => {
    const id = idempotencyId(context);
    if (id) await store.release(id);
  };
  server.onSettleFailure(async (context) => {
    await release(context);
  });
  server.onVerifiedPaymentCanceled(release);

  return replays;
}
