import type { Dictionary } from "@/i18n";

export type NavKey = keyof Dictionary["nav"]["links"];

export interface NavItem {
  key: NavKey;
  href: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "collection", href: "/collection" },
  { key: "racingRoom", href: "/racing" },
  { key: "reports", href: "/reports" },
  { key: "ledger", href: "/ledger" },
  { key: "developers", href: "/developers" },
];

/** Section highlighted in the landing navbar, as in the approved design. */
export const ACTIVE_NAV_KEY: NavKey = "racingRoom";
