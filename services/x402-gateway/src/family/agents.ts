/**
 * The Gangstapp family (ADR 0011): four agents, each with its OWN Hedera
 * testnet account and key, and one real job each. The gateway holds their
 * keys as hosting secrets; nothing here is secret.
 */
export type FamilyAgentId = "augusto" | "ottavio" | "lenny" | "fiore";

export interface FamilyAgentInfo {
  id: FamilyAgentId;
  nickname: string;
  character: string;
  job: string;
}

export const FAMILY_AGENTS: readonly FamilyAgentInfo[] = [
  { id: "augusto", nickname: "Augusto", character: "the-don", job: "treasury" },
  { id: "ottavio", nickname: "Ottavio", character: "the-consigliere", job: "services" },
  { id: "lenny", nickname: "Lenny", character: "the-accountant", job: "books" },
  { id: "fiore", nickname: "Fiore", character: "the-broker", job: "procurement" },
];

/** Env var prefix for an agent's account and key. Ottavio keeps the original AGENT_* names. */
export function familyEnvPrefix(id: FamilyAgentId): string {
  return id === "ottavio" ? "AGENT" : id.toUpperCase();
}

export function isFamilyAgentId(value: string): value is FamilyAgentId {
  return FAMILY_AGENTS.some((a) => a.id === value);
}
