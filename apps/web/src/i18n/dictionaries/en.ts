/**
 * English UI copy. Every user-facing string in components comes from here.
 * Placeholders use {name} syntax and are filled with `format()`.
 */
export const en = {
  meta: {
    title: "Gangstapp — The Family for Agents",
    description:
      "Collect agent NFTs, build your underworld crew of agents and follow simulated night races on Hedera Testnet.",
  },
  nav: {
    label: "Main",
    home: "Gangstapp home",
    brand: "GANGSTAPP",
    links: {
      collection: "Collection",
      racingRoom: "Racing Room",
      reports: "Reports",
      developers: "Developers",
    },
    network: "TESTNET",
    networkLabel: "Connected network: Hedera Testnet",
    connectWallet: "Connect Wallet",
    openMenu: "Open menu",
    closeMenu: "Close menu",
  },
  hero: {
    tagline: ["THE FAMILY FOR AGENTS", "HORSES", "NFTs", "HIGHER STAKES"],
    titleLine1: "Place your picks.",
    titleLine2Lead: "Join the ",
    titleLine2Highlight: "Agents",
    titleLine2Tail: ".",
    bodyLead: "Collect agent NFTs, build your underworld crew of agents, and race for rewards in ",
    bodyBrand: "GANGSTAPP",
    bodyTail: " on Hedera Testnet.",
    ctaBuy: "Buy an Agent Card",
    ctaRacing: "Enter the Racing Room",
  },
  racing: {
    title: "Racing Room",
    raceLine: "RACE #{number} • {name} • {distance}",
    startsIn: "STARTS IN",
    countdownLabel: "Race starts in {minutes} minutes {seconds} seconds",
    runnersLegend: "Choose a runner",
    trend: {
      up: "Odds shortening",
      flat: "Odds steady",
      down: "Odds drifting",
    },
    chipsLegend: "Choose demo points",
    chipLabel: "{value} demo points",
    simulated: "Simulated · no real money",
    pick: "Pick #{number} – {odds}",
    footer: ["PLAY ON HEDERA TESTNET", "AGENT NFT BONUSES", "FAIR & TRANSPARENT"],
  },
  collection: {
    title: "The Agent Collection",
    seeAll: "See all {count}",
    roleLine: "{role} • {rating}",
    price: "[ PRICE ]",
    priceLabel: "Price to be announced, paid in HBAR",
  },
  ticker: {
    live: "LIVE",
    label: "Live race and family updates",
  },
  art: {
    pending: "Art pending",
    bossDesk:
      "The Don, a gorilla in a pinstripe suit, at his desk with a laptop and a golden horse statue",
    racetrack: "The Gangstapp racetrack grandstand at night, full of spectators",
    racehorses: "Racehorses number 3, 1 and 4 galloping with their jockeys",
    logoHat: "Gangstapp fedora logo",
  },
} as const;

/** Shape every locale must implement. */
export type Dictionary = DeepString<typeof en>;

type DeepString<T> = T extends string
  ? string
  : T extends readonly (infer U)[]
    ? readonly DeepString<U>[]
    : { readonly [K in keyof T]: DeepString<T[K]> };
