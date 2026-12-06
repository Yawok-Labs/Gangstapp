import {
  AccountId,
  Client,
  Hbar,
  HbarUnit,
  type PrivateKey,
  TransferTransaction,
} from "@hiero-ledger/sdk";

import type { Logger } from "../logger.js";

import type { FamilyAgentId } from "./agents.js";
import type { FamilyState } from "./state.js";

/**
 * Augusto's job (ADR 0011): keep every working agent above a minimum balance
 * by topping it up from the family treasury, within hard limits.
 *
 * These are transfers between family accounts: capital, never revenue. The
 * Go ledger classifies them as funding / withdrawal because all family
 * accounts are listed as team accounts.
 */
export interface TreasuryPolicy {
  /** Top up an agent whose balance falls below this. */
  minTinybar: bigint;
  /** Bring it back up to this. */
  targetTinybar: bigint;
  /** Most Augusto may send per UTC day, in total. */
  dailyLimitTinybar: bigint;
  /** Augusto never goes below this himself. */
  reserveTinybar: bigint;
}

export interface TreasuryRail {
  balanceOf(account: string): Promise<bigint>;
  transfer(to: string, tinybar: bigint, memo: string): Promise<string>;
}

export interface TopUp {
  agent: FamilyAgentId;
  account: string;
  tinybar: string;
  transactionId: string;
  at: string;
}

export const TOP_UP_MEMO = "Gangstapp treasury top-up";

export class Treasurer {
  private day = "";
  private sentToday = 0n;
  private recent: TopUp[] = [];
  private running: Promise<TopUp[]> | undefined;

  constructor(
    private readonly options: {
      treasuryAccount: string;
      beneficiaries: Partial<Record<FamilyAgentId, string>>;
      policy: TreasuryPolicy;
      rail: TreasuryRail;
      state: FamilyState;
      logger: Logger;
      now?: () => Date;
    },
  ) {}

  list(): TopUp[] {
    return this.recent;
  }

  private sentSoFarToday(): bigint {
    const today = (this.options.now?.() ?? new Date()).toISOString().slice(0, 10);
    if (today !== this.day) {
      this.day = today;
      this.sentToday = 0n;
    }
    return this.sentToday;
  }

  /** One pass over the family. Never runs twice at once. */
  tick(): Promise<TopUp[]> {
    this.running ??= this.run().finally(() => {
      this.running = undefined;
    });
    return this.running;
  }

  private async run(): Promise<TopUp[]> {
    const { state, rail, policy, logger, treasuryAccount } = this.options;
    if (state.isPaused("augusto")) return [];
    const done: TopUp[] = [];
    for (const [agent, account] of Object.entries(this.options.beneficiaries) as [
      FamilyAgentId,
      string,
    ][]) {
      if (state.isPaused(agent)) continue;
      const balance = await rail.balanceOf(account);
      if (balance >= policy.minTinybar) continue;
      const amount = policy.targetTinybar - balance;
      if (this.sentSoFarToday() + amount > policy.dailyLimitTinybar) {
        logger.log("warn", "treasury daily limit reached", { agent, needed: amount.toString() });
        continue;
      }
      const treasury = await rail.balanceOf(treasuryAccount);
      if (treasury - amount < policy.reserveTinybar) {
        logger.log("warn", "treasury would drop below its reserve", { agent });
        continue;
      }
      const transactionId = await rail.transfer(account, amount, `${TOP_UP_MEMO} for ${agent}`);
      this.sentToday += amount;
      const topUp: TopUp = {
        agent,
        account,
        tinybar: amount.toString(),
        transactionId,
        at: (this.options.now?.() ?? new Date()).toISOString(),
      };
      this.recent = [topUp, ...this.recent].slice(0, 20);
      done.push(topUp);
      logger.log("info", "treasury top-up", { ...topUp });
    }
    return done;
  }

  start(intervalMs: number): () => void {
    const tick = () => {
      this.tick().catch((error: unknown) => {
        this.options.logger.log("warn", "treasury pass failed", {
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

/** Mirror Node balances + transfers signed by Augusto's own key. Testnet only. */
export function hederaTreasuryRail(
  mirrorNodeUrl: string,
  treasuryAccount: string,
  treasuryKey: PrivateKey,
  fetchImpl: typeof fetch = fetch,
): TreasuryRail {
  const client = Client.forTestnet().setOperator(
    AccountId.fromString(treasuryAccount),
    treasuryKey,
  );
  client.setDefaultMaxTransactionFee(new Hbar(1));
  return {
    async balanceOf(account) {
      const response = await fetchImpl(`${mirrorNodeUrl}/api/v1/balances?account.id=${account}`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!response.ok) throw new Error(`mirror node answered ${response.status}`);
      const body = (await response.json()) as { balances?: { balance?: number }[] };
      const balance = body.balances?.[0]?.balance;
      if (typeof balance !== "number") throw new Error(`no balance for ${account}`);
      return BigInt(balance);
    },
    async transfer(to, tinybar, memo) {
      const amount = Hbar.from(tinybar.toString(), HbarUnit.Tinybar);
      const response = await new TransferTransaction()
        .addHbarTransfer(treasuryAccount, amount.negated())
        .addHbarTransfer(to, amount)
        .setTransactionMemo(memo)
        .execute(client);
      await response.getReceipt(client);
      return response.transactionId.toString();
    },
  };
}
