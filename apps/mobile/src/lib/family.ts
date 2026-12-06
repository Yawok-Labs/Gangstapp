/**
 * The Famiglia: Gangstapp's agents. Characters come from the Agent Card
 * collection (packages/collection); nicknames and jobs from the mobile
 * wireframes. Each agent has (or will have) its OWN Hedera testnet account.
 *
 * An agent without an account is shown as "being set up", never with
 * invented balances. Roles describe real jobs done by code, not flavour.
 */
export type AgentStatus = "active" | "paused" | "provisioning";

export interface FamilyAgent {
  id: string;
  nickname: string;
  /** Character id in packages/collection (portrait and card). */
  character: string;
  title: string;
  species: string;
  role: string;
  job: string;
  /** Hedera testnet account, once created. */
  account?: string;
  /** Bundled portrait (`require` returns an asset id). */
  portrait: number;
  /** Portrait backdrop, from the collection palette. */
  backdrop: string;
  /** What the agent may do with its money, enforced server-side. */
  guardrails: string[];
}

export const FAMILY: readonly FamilyAgent[] = [
  {
    id: "augusto",
    nickname: "Augusto",
    character: "the-don",
    title: "The Don",
    species: "Gorilla",
    role: "Treasury",
    job: "Holds the family reserve and tops up any agent that falls below its minimum.",
    account: "0.0.11758069",
    portrait: require("../../assets/art/agents/the-don.webp"),
    backdrop: "#5b2a86",
    guardrails: [
      "Moves HBAR only to family accounts (capital, never revenue)",
      "Tops up below 3 ℏ, back to 8 ℏ",
      "Max 20 ℏ a day; never goes below its own 10 ℏ reserve",
    ],
  },
  {
    id: "ottavio",
    nickname: "Ottavio",
    character: "the-consigliere",
    title: "The Consigliere",
    species: "African lioness",
    role: "Services",
    job: "Sells account health reports and Agent Cards over x402, and buys the AI summaries it needs from Rhizo.",
    account: "0.0.11750901",
    portrait: require("../../assets/art/agents/the-consigliere.webp"),
    backdrop: "#1f7a7a",
    guardrails: [
      "Pays only Rhizo (0.0.11716689), in HBAR, on testnet",
      "Max 0.08 ℏ per summary, below the 0.1 ℏ report price",
      "Daily inference budget: 2 ℏ",
    ],
  },
  {
    id: "lenny",
    nickname: "Lenny",
    character: "the-accountant",
    title: "The Accountant",
    species: "Owl",
    role: "Books",
    job: "Keeps the family's books and publishes every transaction on Hedera Consensus Service.",
    account: "0.0.11758071",
    portrait: require("../../assets/art/agents/the-accountant.webp"),
    backdrop: "#2b4a8a",
    guardrails: [
      "Only it can write to the books topic (submit key)",
      "Max 200 HCS messages per day",
      "Max fee 1 ℏ per message",
    ],
  },
  {
    id: "fiore",
    nickname: "Fiore",
    character: "the-broker",
    title: "The Broker",
    species: "Fox",
    role: "Procurement",
    job: "Buys services from other teams when the family commissions a job: today, an AI read of the family’s books from Rhizo.",
    account: "0.0.11758074",
    portrait: require("../../assets/art/agents/the-broker.webp"),
    backdrop: "#7a3a1f",
    guardrails: [
      "Pays only Rhizo (0.0.11716689), in HBAR, on testnet",
      "Max 0.08 ℏ per job",
      "Daily budget: 1 ℏ",
      "Acts only when the owner commissions it",
    ],
  },
];

export function agentById(id: string): FamilyAgent | undefined {
  return FAMILY.find((agent) => agent.id === id);
}

export function agentByAccount(account: string): FamilyAgent | undefined {
  return FAMILY.find((agent) => agent.account === account);
}
