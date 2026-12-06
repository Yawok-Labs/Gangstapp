import { constants } from "node:fs";
import { access, mkdir } from "node:fs/promises";
import { dirname } from "node:path";

/**
 * Fails at startup when a data file (orders, receipts) cannot be written.
 * Without this check the first write would fail after a buyer has paid.
 * Creates the parent directory if it is missing.
 */
export async function assertWritableFile(file: string): Promise<void> {
  const dir = dirname(file);
  try {
    await mkdir(dir, { recursive: true });
    await access(dir, constants.W_OK);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`data file ${file} is not writable (${reason})`);
  }
}
