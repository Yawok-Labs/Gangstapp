import { createContext, type ReactNode, useContext, useMemo } from "react";

import { type FamilyStatus, fetchFamilyStatus, type LiveStatus } from "./api";
import { type Remote, useRemote } from "./useRemote";

interface StatusContext {
  remote: Remote<FamilyStatus>;
  refresh: () => Promise<void>;
  /** Live status, or "unknown" while the gateway can't be read (never guessed). */
  statusOf: (id: string) => LiveStatus | "unknown";
}

const Context = createContext<StatusContext | null>(null);

export function FamilyStatusProvider({ children }: { children: ReactNode }) {
  const { remote, refresh } = useRemote(fetchFamilyStatus);
  const value = useMemo<StatusContext>(
    () => ({
      remote,
      refresh,
      statusOf: (id) =>
        remote.state === "ready" ? (remote.data.agents[id] ?? "unknown") : "unknown",
    }),
    [remote, refresh],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useFamilyStatus(): StatusContext {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("useFamilyStatus must be used inside FamilyStatusProvider");
  return ctx;
}

export const STATUS_LABEL: Record<
  LiveStatus | "unknown",
  { label: string; tone: "green" | "orange" | "muted" }
> = {
  active: { label: "Active", tone: "green" },
  paused: { label: "Paused", tone: "orange" },
  not_set_up: { label: "Being set up", tone: "muted" },
  unknown: { label: "Status unknown", tone: "muted" },
};
