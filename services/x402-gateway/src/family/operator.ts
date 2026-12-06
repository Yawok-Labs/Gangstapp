import { createHash, timingSafeEqual } from "node:crypto";

import type { Context, Next } from "hono";

/**
 * Owner actions (pause, commission) need the operator key (ADR 0011).
 * The gateway stores only its SHA-256, so the secret on the host can't be
 * replayed as the key. Comparison is constant-time.
 */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function operatorKeyMatches(presented: string, expectedSha256: string): boolean {
  const actual = Buffer.from(sha256Hex(presented), "hex");
  const expected = Buffer.from(expectedSha256, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function requireOperator(expectedSha256: string) {
  return async (c: Context, next: Next) => {
    const header = c.req.header("Authorization") ?? "";
    const key = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!key || !operatorKeyMatches(key, expectedSha256)) {
      return c.json(
        { error: { code: "operator_key_required", message: "a valid operator key is required" } },
        401,
      );
    }
    await next();
  };
}
