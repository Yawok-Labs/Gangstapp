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
    connectWalletSoon: "Wallet login is coming soon",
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
    live: "NEWS",
    label: "Gangstapp announcements",
  },
  pages: {
    statusInProgress: "IN PROGRESS",
    statusPlanned: "PLANNED",
    upcoming: "What will be here",
    backHome: "Back to the landing",
    testnet: "Hedera Testnet · test HBAR has no real value",
    collection: {
      title: "Agent Collection",
      lead: "Agent Card NFTs minted with the Hedera Token Service on Testnet. People and AI agents will buy them over x402, without installing anything.",
      items: [
        "Catalogue with availability read live from Hedera",
        "Purchase over x402 for 1 test ℏ, with the NFT sent to your account",
        "Every sale verifiable on HashScan",
      ],
    },
    developers: {
      title: "Developers",
      lead: "Gangstapp services are built for other agents: discover them, pay over x402 on Hedera Testnet and verify the result on-chain. No app and no sign-up.",
      items: [
        "Free catalogue endpoint",
        "Agent Card NFT purchase (1 test ℏ)",
        "Paid agent report (0.1 test ℏ) with a free sample",
        "curl and x402 client examples",
      ],
    },
    reports: {
      title: "Reports",
      lead: "Reports produced by Gangstapp agents and sold to other agents over x402. The agent pays its own costs from what it earns.",
      items: [
        "A free sample of each report",
        "Paid report over x402 (0.1 test ℏ)",
        "The agent's income and costs, verifiable on HashScan",
      ],
    },
    racing: {
      title: "Racing Room",
      lead: "Races from a licensed data provider and free, simulated predictions with demo points. No real money, no deposits and no prizes.",
      items: [
        "Race calendar and runners from the provider",
        "Official results with their source and time",
        "Free simulated predictions",
      ],
    },
    notFound: {
      title: "Page not found",
      lead: "This page does not exist.",
    },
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
