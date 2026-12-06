import { readFile, rename, writeFile } from "node:fs/promises";

import type { FamilyAgentId } from "./agents.js";

export interface StatusChange {
  agent: FamilyAgentId;
  paused: boolean;
  at: string;
}

interface Snapshot {
  paused: FamilyAgentId[];
  history: StatusChange[];
}

const MAX_HISTORY = 50;

/**
 * Which family agents are paused (CLAUDE.md §6: the owner can pause an agent).
 * A paused agent stops its job before any money moves. Persisted to a JSON
 * file on the gateway volume so a restart keeps the owner's decision.
 */
export class FamilyState {
  private paused = new Set<FamilyAgentId>();
  private history: StatusChange[] = [];

  private constructor(
    private readonly file: string | undefined,
    private readonly now: () => Date,
  ) {}

  static async load(file?: string, now: () => Date = () => new Date()): Promise<FamilyState> {
    const state = new FamilyState(file, now);
    if (!file) return state;
    try {
      const parsed = JSON.parse(await readFile(file, "utf8")) as Partial<Snapshot>;
      state.paused = new Set(parsed.paused ?? []);
      state.history = (parsed.history ?? []).slice(-MAX_HISTORY);
    } catch {
      // No file yet: everyone active.
    }
    return state;
  }

  isPaused(agent: FamilyAgentId): boolean {
    return this.paused.has(agent);
  }

  async setPaused(agent: FamilyAgentId, paused: boolean): Promise<StatusChange> {
    const change: StatusChange = { agent, paused, at: this.now().toISOString() };
    if (paused) this.paused.add(agent);
    else this.paused.delete(agent);
    this.history = [...this.history, change].slice(-MAX_HISTORY);
    if (this.file) {
      const snapshot: Snapshot = { paused: [...this.paused], history: this.history };
      await writeFile(`${this.file}.tmp`, JSON.stringify(snapshot));
      await rename(`${this.file}.tmp`, this.file);
    }
    return change;
  }

  lastChange(agent: FamilyAgentId): StatusChange | undefined {
    return this.history.findLast((c) => c.agent === agent);
  }
}
