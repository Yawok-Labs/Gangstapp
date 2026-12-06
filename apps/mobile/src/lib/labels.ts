import type { EntryTag } from "./books";

/** Ledger categories in plain words (same meaning as the web's ledger page). */
export const CATEGORY: Record<string, string> = {
  x402_payment: "Sale (x402)",
  buyer_refund: "Refund to buyer",
  fee_setup: "Setup fee",
  fee_delivery: "Delivery fee",
  fee_operations: "Network fee",
  x402_input: "Input bought (x402)",
  transfer_out: "Transfer out",
  team_funding: "Funding from the family",
  external_inflow: "Inflow (not a sale)",
  team_withdrawal: "Withdrawal to the family",
};

export const TAG: Record<
  EntryTag,
  { label: string; tone: "green" | "blue" | "violet" | "orange" | "gold" | "muted" | "red" }
> = {
  external: { label: "External", tone: "green" },
  team: { label: "Own buyer", tone: "blue" },
  roundTrip: { label: "Swap", tone: "violet" },
  input: { label: "Input", tone: "orange" },
  capital: { label: "Capital", tone: "gold" },
  setup: { label: "Setup", tone: "muted" },
  fee: { label: "Fee", tone: "muted" },
  refund: { label: "Refund", tone: "red" },
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Dec 6 · 04:52 UTC" — always UTC, like the chain. */
export function utc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${MONTHS[d.getUTCMonth()] ?? ""} ${d.getUTCDate()} · ${hh}:${mm} UTC`;
}
