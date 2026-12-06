import type { RoutesConfig } from "@x402/core/server";
import type { Hono } from "hono";

import type { ReportSettings } from "../config.js";
import { HBAR_ASSET, isEntityId } from "../hedera.js";
import { RETRY_SAFE_EXTENSIONS } from "../idempotency.js";
import type { Logger } from "../logger.js";

import type { ReportSummarizer } from "../inference/summary.js";

import { type AccountDataSource, buildAccountReport, hbarString } from "./accountHealth.js";

/**
 * Account health report over x402 (backlog point 4).
 *
 * - `GET /api/v1/reports/account-health/sample`: free, the agent's own account.
 * - `GET /api/v1/reports/account-health?account=0.0.x`: 0.1 ℏ to the agent.
 *
 * The account is validated BEFORE the 402, and a report that cannot be built
 * answers >= 400 so the payment middleware cancels settlement: nobody pays
 * for an error.
 */

export const REPORT_PATH = "/api/v1/reports/account-health";
export const REPORT_SAMPLE_PATH = `${REPORT_PATH}/sample`;
const SAMPLE_CACHE_MS = 60_000;

export interface ReportDeps {
  config: ReportSettings;
  network: `${string}:${string}`;
  mirrorNodeUrl: string;
  maxTimeoutSeconds: number;
  source: AccountDataSource;
  logger: Logger;
  /** Adds an AI summary bought by the agent to paid reports (never to the free sample). */
  summarizer?: ReportSummarizer;
  now?: () => Date;
}

const errorBody = (code: string, message: string) => ({ error: { code, message } });

export function reportPaymentRoutes(deps: ReportDeps): RoutesConfig {
  return {
    [`GET ${REPORT_PATH}`]: {
      accepts: [
        {
          scheme: "exact",
          network: deps.network,
          payTo: deps.config.agentAccountId,
          price: { amount: deps.config.priceTinybar, asset: HBAR_ASSET },
          maxTimeoutSeconds: deps.maxTimeoutSeconds,
        },
      ],
      description:
        "Gangstapp account health report: HBAR in/out, fees, counterparties, runway and warnings for any Hedera testnet account",
      mimeType: "application/json",
      extensions: RETRY_SAFE_EXTENSIONS,
    },
  };
}

export function mountReportRoutes(app: Hono, deps: ReportDeps): void {
  const { config, source } = deps;
  const now = deps.now ?? (() => new Date());
  const build = async (accountId: string) => {
    const data = await source.load(accountId);
    return data
      ? buildAccountReport(data, {
          network: deps.network,
          mirrorNodeUrl: deps.mirrorNodeUrl,
          now: now(),
        })
      : undefined;
  };

  let sample: { at: number; body: unknown } | undefined;
  app.get(REPORT_SAMPLE_PATH, async (c) => {
    if (!sample || now().getTime() - sample.at > SAMPLE_CACHE_MS) {
      try {
        const report = await build(config.agentAccountId);
        if (!report) return c.json(errorBody("account_not_found", "agent account not found"), 404);
        sample = {
          at: now().getTime(),
          body: {
            sample: true,
            price: {
              asset: "HBAR",
              tinybar: config.priceTinybar,
              hbar: hbarString(BigInt(config.priceTinybar)),
            },
            note: `Free sample: the report of the Gangstapp agent's own account. Any account costs ${hbarString(BigInt(config.priceTinybar))} HBAR at GET ${REPORT_PATH}?account=0.0.x (x402).`,
            report,
          },
        };
      } catch {
        return c.json(errorBody("mirror_unavailable", "could not read the Mirror Node"), 503);
      }
    }
    return c.json(sample.body);
  });

  // Before the payment middleware: never ask for money for an invalid account.
  app.use(REPORT_PATH, async (c, next) => {
    if (c.req.method !== "GET") return next();
    const account = c.req.query("account")?.trim() ?? "";
    if (!isEntityId(account)) {
      return c.json(errorBody("invalid_account", "pass ?account=0.0.x (a Hedera account id)"), 400);
    }
    try {
      if (!(await source.exists(account))) {
        return c.json(
          errorBody("account_not_found", `account ${account} not found on testnet`),
          404,
        );
      }
    } catch {
      return c.json(errorBody("mirror_unavailable", "could not read the Mirror Node"), 503);
    }
    return next();
  });
}

/** The paid handler; registered after the payment middleware. */
export function mountReportHandler(app: Hono, deps: ReportDeps): void {
  const now = deps.now ?? (() => new Date());
  app.get(REPORT_PATH, async (c) => {
    const account = c.req.query("account")?.trim() ?? "";
    try {
      const data = await deps.source.load(account);
      if (!data) {
        return c.json(errorBody("account_not_found", `account ${account} not found`), 404);
      }
      const report = buildAccountReport(data, {
        network: deps.network,
        mirrorNodeUrl: deps.mirrorNodeUrl,
        now: now(),
      });
      if (!deps.summarizer) return c.json(report);
      return c.json({ ...report, aiSummary: await deps.summarizer.summarize(report) });
    } catch (error) {
      deps.logger.log("error", "account report failed", {
        account,
        error: error instanceof Error ? error.message : String(error),
      });
      // >= 400: the payment middleware cancels settlement, so nothing is charged.
      return c.json(
        errorBody("mirror_unavailable", "could not build the report; you were not charged"),
        503,
      );
    }
  });
}
