import { createContext, type ReactNode, useContext, useMemo } from "react";

import { type AgentLedger, fetchAgentLedger } from "./api";
import { type FamilyBooks, type FamilyEntry, familyBooks, familyEntries } from "./books";
import { FAMILY } from "./family";
import { type Remote, useRemote } from "./useRemote";

export interface FamilyData {
  /** Ledgers by family agent id (only agents with an account). */
  ledgers: Record<string, AgentLedger>;
  books: FamilyBooks;
  entries: FamilyEntry[];
}

interface FamilyContext {
  remote: Remote<FamilyData>;
  refreshing: boolean;
  refresh: () => Promise<void>;
}

const Context = createContext<FamilyContext | null>(null);

/** Loads every agent's ledger once for all tabs; pull to refresh anywhere. */
export function FamilyDataProvider({ children }: { children: ReactNode }) {
  const { remote, refreshing, refresh } = useRemote<FamilyData>(async () => {
    const withAccounts = FAMILY.filter((a) => a.account);
    const loaded = await Promise.all(
      withAccounts.map(async (a) => [a.id, await fetchAgentLedger(a.account ?? "")] as const),
    );
    const ledgers: Record<string, AgentLedger> = {};
    for (const [id, ledger] of loaded) if (ledger) ledgers[id] = ledger;
    if (Object.keys(ledgers).length === 0) return undefined;
    return {
      ledgers,
      books: familyBooks(Object.values(ledgers).map((l) => l.summary)),
      entries: familyEntries(
        Object.entries(ledgers).map(([agentId, l]) => ({ agentId, entries: l.entries })),
      ),
    };
  });
  const value = useMemo(() => ({ remote, refreshing, refresh }), [remote, refreshing, refresh]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useFamilyData(): FamilyContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useFamilyData must be used inside FamilyDataProvider");
  return ctx;
}
