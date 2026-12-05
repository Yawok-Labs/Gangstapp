/**
 * SAMPLE DATA — illustrative content for the landing page only.
 * Races are a free simulation on Hedera Testnet (CLAUDE.md §4.2): chips are demo
 * points with no monetary value. Replace with API data once services/api serves it.
 */

import { CHARACTERS } from "@gangstapp/collection";

export type LaneColor = "orange" | "blue" | "green" | "white";
export type Coat = "grey" | "bay" | "chestnut" | "white" | "black";
export type Trend = "up" | "flat" | "down";

export interface Odds {
  numerator: number;
  denominator: number;
}

export interface Runner {
  number: number;
  name: string;
  lane: LaneColor;
  coat: Coat;
  trend: Trend;
  odds: Odds;
}

export interface Race {
  number: number;
  name: string;
  distanceMeters: number;
  /** Seconds until start when the page loads; the demo countdown loops. */
  startsInSeconds: number;
  runners: readonly Runner[];
}

export type AgentBackdrop = "red" | "mint" | "violet";
export type RoleTone = "orange" | "neutral" | "gold";

export interface AgentCard {
  id: "the-don" | "the-accountant" | "the-broker";
  name: string;
  role: string;
  rating: string;
  backdrop: AgentBackdrop;
  roleTone: RoleTone;
  featured: boolean;
}

export type TickerTone = "default" | "positive";

export interface TickerItem {
  id: string;
  segments: readonly { text: string; tone: TickerTone }[];
}

export const SAMPLE_RACE: Race = {
  number: 108,
  name: "NIGHT MILE",
  distanceMeters: 1200,
  startsInSeconds: 4 * 60 + 12,
  runners: [
    {
      number: 1,
      name: "Midnight Ledger",
      lane: "orange",
      coat: "grey",
      trend: "up",
      odds: { numerator: 5, denominator: 2 },
    },
    {
      number: 2,
      name: "Silk Tie",
      lane: "blue",
      coat: "bay",
      trend: "flat",
      odds: { numerator: 3, denominator: 1 },
    },
    {
      number: 3,
      name: "Lucky Fedora",
      lane: "green",
      coat: "chestnut",
      trend: "down",
      odds: { numerator: 9, denominator: 2 },
    },
    {
      number: 4,
      name: "Velvet Hoof",
      lane: "white",
      coat: "white",
      trend: "flat",
      odds: { numerator: 8, denominator: 1 },
    },
  ],
};

/** Runner preselected on load, as in the approved design. */
export const SAMPLE_DEFAULT_PICK = 3;

/** Demo points, not money. */
export const SAMPLE_CHIPS = [10, 25, 50, 100] as const;
export type ChipValue = (typeof SAMPLE_CHIPS)[number];

/** Cards in the Agent Card collection (packages/collection). */
export const SAMPLE_AGENT_TOTAL = CHARACTERS.length;

export const SAMPLE_AGENTS: readonly AgentCard[] = [
  {
    id: "the-don",
    name: "The Don",
    role: "BOSS",
    rating: "11/10",
    backdrop: "red",
    roleTone: "orange",
    featured: true,
  },
  {
    id: "the-accountant",
    name: "The Accountant",
    role: "ANALYST",
    rating: "13/10",
    backdrop: "mint",
    roleTone: "neutral",
    featured: false,
  },
  {
    id: "the-broker",
    name: "The Broker",
    role: "DEALER",
    rating: "12/10",
    backdrop: "violet",
    roleTone: "gold",
    featured: false,
  },
];

/**
 * Ticker items. Only announcements and facts about the project: no invented
 * balances, results or activity that could pass for real data. Copy comes
 * from the dictionary so it is translated.
 */
export function tickerItems(messages: {
  network: string;
  agentsLead: string;
  agentsTail: string;
  racing: string;
  developers: string;
}): readonly TickerItem[] {
  return [
    { id: "network", segments: [{ text: messages.network, tone: "default" }] },
    {
      id: "agents",
      segments: [
        { text: messages.agentsLead, tone: "positive" },
        { text: messages.agentsTail, tone: "default" },
      ],
    },
    { id: "racing", segments: [{ text: messages.racing, tone: "default" }] },
    { id: "developers", segments: [{ text: messages.developers, tone: "default" }] },
  ];
}
