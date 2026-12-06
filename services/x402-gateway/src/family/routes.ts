import type { Context, Hono, Next } from "hono";

import type { FamilySettings } from "../config.js";
import { IDEMPOTENCY_HEADER, isValidIdempotencyKey } from "../idempotency.js";

import { FAMILY_AGENTS, type FamilyAgentId, isFamilyAgentId } from "./agents.js";
import type { CommissionDesk } from "./commission.js";
import { requireOperator } from "./operator.js";
import type { FamilyState } from "./state.js";
import type { Treasurer } from "./treasury.js";

export const FAMILY_API = "/api/v1/family";

export interface FamilyDeps {
  settings: FamilySettings;
  state: FamilyState;
  desk?: CommissionDesk;
  treasurer?: Treasurer;
  hcsLedgerTopic?: string;
}

const error = (c: Context, status: 400 | 404 | 409 | 503, code: string, message: string) =>
  c.json({ error: { code, message } }, status);

/** Refuses a paid route while its agent is paused, before any payment is verified. */
export function refuseWhilePaused(state: FamilyState, agent: FamilyAgentId) {
  return async (c: Context, next: Next) => {
    if (state.isPaused(agent)) {
      return error(c, 503, "agent_paused", `${agent} is paused by its owner; nothing was charged`);
    }
    await next();
  };
}

/**
 * The family's public status and the owner's actions (ADR 0011).
 * Reads are public; pause, resume and commission need the operator key.
 */
export function mountFamilyRoutes(app: Hono, deps: FamilyDeps): void {
  const { settings, state, desk, treasurer } = deps;

  app.get(FAMILY_API, (c) =>
    c.json({
      network: "hedera:testnet",
      operatorActions: settings.operatorKeySha256 ? "enabled" : "disabled",
      hcsLedgerTopic: deps.hcsLedgerTopic ?? null,
      agents: FAMILY_AGENTS.map((a) => {
        const account = settings.accounts[a.id];
        const last = state.lastChange(a.id);
        return {
          id: a.id,
          nickname: a.nickname,
          character: a.character,
          job: a.job,
          account: account ?? null,
          status: !account ? "not_set_up" : state.isPaused(a.id) ? "paused" : "active",
          ...(last ? { statusSince: last.at } : {}),
        };
      }),
    }),
  );

  app.get(`${FAMILY_API}/commissions`, (c) => c.json({ commissions: desk?.list() ?? [] }));
  app.get(`${FAMILY_API}/treasury`, (c) =>
    c.json({
      treasurer: settings.accounts.augusto ?? null,
      policy: settings.treasury
        ? {
            minTinybar: settings.treasury.minTinybar.toString(),
            targetTinybar: settings.treasury.targetTinybar.toString(),
            dailyLimitTinybar: settings.treasury.dailyLimitTinybar.toString(),
            reserveTinybar: settings.treasury.reserveTinybar.toString(),
          }
        : null,
      topUps: treasurer?.list() ?? [],
    }),
  );

  if (!settings.operatorKeySha256) return;
  const operator = requireOperator(settings.operatorKeySha256);

  for (const action of ["pause", "resume"] as const) {
    app.post(`${FAMILY_API}/agents/:id/${action}`, operator, async (c) => {
      const id = c.req.param("id") ?? "";
      if (!isFamilyAgentId(id) || !settings.accounts[id]) {
        return error(c, 404, "unknown_agent", "no family agent with an account by that id");
      }
      const change = await state.setPaused(id, action === "pause");
      return c.json({ agent: id, status: change.paused ? "paused" : "active", at: change.at });
    });
  }

  app.post(`${FAMILY_API}/commissions`, operator, async (c) => {
    if (!desk) return error(c, 503, "not_configured", "Fiore is not set up on this gateway");
    if (state.isPaused("fiore")) {
      return error(c, 409, "agent_paused", "Fiore is paused; nothing was bought");
    }
    const key = c.req.header(IDEMPOTENCY_HEADER)?.trim();
    if (key !== undefined && !isValidIdempotencyKey(key)) {
      return error(
        c,
        400,
        "invalid_idempotency_key",
        "Idempotency-Key must be 8-128 chars of [A-Za-z0-9._:-]",
      );
    }
    const { commission, replayed } = await desk.commission(key);
    return c.json({ commission, replayed }, replayed ? 200 : 201);
  });
}
