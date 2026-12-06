/**
 * Generates the family's operator key (ADR 0011) and stores it in the root
 * .env as OPERATOR_KEY, with its hash as OPERATOR_KEY_SHA256. Prints neither.
 *
 *   pnpm family:operator-key
 *
 * The gateway only receives OPERATOR_KEY_SHA256 (a Fly secret). The owner
 * types OPERATOR_KEY into the mobile app's Profile tab. Refuses to replace one.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { sha256Hex } from "../src/family/operator.js";

import { setEnv } from "./lib.js";

const ENV_FILE = path.resolve(import.meta.dirname, "../../../.env");
if (process.env.OPERATOR_KEY?.trim()) {
  console.log("OPERATOR_KEY is already set in .env; not replacing it.");
  process.exit(0);
}
const key = `gfam_${randomBytes(24).toString("base64url")}`;
let env = readFileSync(ENV_FILE, "utf8");
env = setEnv(env, "OPERATOR_KEY", key);
env = setEnv(env, "OPERATOR_KEY_SHA256", sha256Hex(key));
writeFileSync(ENV_FILE, env);
console.log("✓ OPERATOR_KEY and OPERATOR_KEY_SHA256 saved to .env (not printed).");
