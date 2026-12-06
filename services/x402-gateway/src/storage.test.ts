import { chmod, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { assertWritableFile } from "./storage.js";

describe("assertWritableFile", () => {
  let dir: string | undefined;
  afterEach(async () => {
    if (dir) {
      await chmod(dir, 0o700);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("creates a missing parent directory", async () => {
    dir = await mkdtemp(join(tmpdir(), "gw-"));
    await expect(assertWritableFile(join(dir, "data", "orders.jsonl"))).resolves.toBeUndefined();
  });

  it.skipIf(process.getuid?.() === 0)("rejects a read-only directory", async () => {
    dir = await mkdtemp(join(tmpdir(), "gw-"));
    await chmod(dir, 0o500);
    await expect(assertWritableFile(join(dir, "orders.jsonl"))).rejects.toThrow(/not writable/);
  });
});
