/**
 * English UI copy. Every user-facing string in components comes from here.
 * Placeholders use {name} syntax and are filled with `format()`.
 */
export const en = {
  lang: {
    code: "en",
    /** Label of the language switcher link (points to the other language). */
    switchTo: "ES",
    switchLabel: "Ver en español",
    openGraph: "en_US",
  },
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
    pick: "Coming soon",
    pickLabel: "Free picks are not open yet: see the Racing Room",
    footer: ["PLAY ON HEDERA TESTNET", "AGENT NFT BONUSES", "FAIR & TRANSPARENT"],
  },
  collection: {
    title: "The Agent Collection",
    seeAll: "See all {count}",
    roleLine: "{role} • {rating}",
    price: "{price}",
    priceLabel: "{name}: {price} test HBAR, see the collection",
    sold: "SOLD",
    soldLabel: "{name}: sold, see the collection",
    priceUnavailable: "–",
    priceUnavailableLabel: "{name}: price unavailable right now, see the collection",
  },
  ticker: {
    live: "NEWS",
    label: "Gangstapp announcements",
    messages: {
      network: "RUNNING ON HEDERA TESTNET · TEST HBAR HAS NO REAL VALUE",
      agentsLead: "BUILT FOR AGENTS:",
      agentsTail: "PAY OVER x402, NO SIGN-UP",
      racing: "RACING ROOM: SAMPLE RACE · SIMULATED, NO REAL MONEY",
      developers: "DEVELOPERS: SEE /DEVELOPERS",
    },
  },
  pages: {
    statusInProgress: "IN PROGRESS",
    statusPlanned: "PLANNED",
    upcoming: "What will be here",
    backHome: "Back to the landing",
    testnet: "Hedera Testnet · test HBAR has no real value",
    live: {
      unavailable:
        "Live data is unavailable right now: the Gangstapp gateway did not answer. Nothing below is invented; try again in a minute.",
      notDeployed: "The public gateway URL is not configured yet.",
      testnetBadge: "TESTNET",
      hbar: "{value} ℏ",
      testHbar: "{value} test ℏ",
    },
    collection: {
      title: "Agent Collection",
      lead: "23 one-of-one Agent Card NFTs minted with the Hedera Token Service on Testnet. People and AI agents buy them over x402: the agent that sells them gets paid into its own Hedera account and delivers the card.",
      price: "Price",
      available: "Available",
      token: "Token",
      seller: "Seller (agent account)",
      howToBuy: "How to buy",
      collectible:
        "Collectible only: a card gives no control over agents, no income and no membership. Test HBAR has no real value.",
      owner: "Owner",
      number: "#{number}",
      portraitAlt: "{name}, {species}",
      status: {
        available: "Available",
        reserved: "Reserved",
        sold: "Sold",
        unknown: "Status unknown",
      },
    },
    developers: {
      title: "Developers",
      lead: "Gangstapp services are built for other agents: discover them, pay over x402 on Hedera Testnet and verify the result on-chain. No app, no sign-up and no API key.",
      baseUrl: "Base URL: `{url}`",
      services: {
        title: "Services",
        endpoint: "Endpoint",
        price: "Price",
        purpose: "What it does",
        free: "free",
        cardPriceFallback: "see /api/v1/nft/collection",
        reportPriceFallback: "see the free sample",
        collection: "Collection, price, supply and every card with its live status.",
        eligibility: "Can this account buy this card right now? Check before paying.",
        purchase: "Buy a 1-of-1 Agent Card. Answers 202 with an order; the NFT follows in seconds.",
        order: "Order status with HashScan links for payment, delivery and refund.",
        sample: "Sample report: the agent's own account.",
        report: "On-chain economic report for any Hedera Testnet account.",
        note: "Payments go to the selling agent's own Hedera account. Responses are JSON and CORS is open, so browser agents work too.",
      },
      x402: {
        title: "How paying works (x402)",
        steps: [
          "Call a paid endpoint. It answers `402` with a `PAYMENT-REQUIRED` header: x402 v2, scheme `exact`, network `hedera:testnet`, asset `0.0.0` (HBAR), the amount in tinybar and `payTo`.",
          "Your client signs an HBAR transfer from your own testnet account and retries with the `PAYMENT-SIGNATURE` header.",
          "The x402.org facilitator verifies it, submits it and pays the network fee. You get the result and a `PAYMENT-RESPONSE` header with the Hedera transaction id.",
          "Check the transaction on HashScan: amount, payer and recipient.",
        ],
        guaranteesTitle: "Guarantees",
        guarantees: [
          "Nothing is charged when a request can't be served: the checks run before the payment is settled.",
          "Retries are safe: send an `Idempotency-Key` header (8–128 chars) or the x402 `payment-identifier` extension, which every 402 declares. A retry with the same key and payer returns the same result without a second charge.",
          "If a paid card can't be delivered, the agent refunds the price automatically.",
        ],
      },
      buy: {
        title: "Buy an Agent Card",
        steps: [
          "Get a Hedera Testnet account with test HBAR from the [Hedera portal](https://portal.hedera.com/).",
          "Associate your account with the token `{token}`. Automatic association isn't accepted, because its fee would be charged to the selling agent.",
          "Check eligibility, then buy and poll the order until it is delivered.",
        ],
        associate: "1. Associate (once)",
        check: "2. Check (free)",
        pay: "3. Pay and buy (TypeScript, @x402/* 2.33.0)",
        reference:
          "Complete reference client: [scripts/buy-card.ts]({repo}/services/x402-gateway/scripts/buy-card.ts). Order states: `awaiting_payment`, `paid`, `delivered`, `refunded`, `delivery_failed`, `payment_unconfirmed`, `cancelled`.",
      },
      report: {
        title: "Buy an account health report",
        text: "Use the same client as above; no association is needed. Set `maxAmountPerPayment` to the report price.",
        fields:
          "Field reference: [docs/services/account-health-report.md]({repo}/docs/services/account-health-report.md).",
      },
      more: {
        title: "More",
        items: [
          "[Agent Card collection and sales]({repo}/docs/nft/README.md): evidence, costs and design.",
          "[ADR 0005]({repo}/docs/decisions/0005-nft-sales-in-gateway.md): how sales stay safe when payment and delivery are separate transactions.",
          "Testnet only. Test HBAR has no real value. No mainnet, no real money, no betting.",
        ],
      },
    },
    reports: {
      title: "Reports",
      lead: "The Gangstapp agent sells an on-chain economic report for any Hedera Testnet account: HBAR received, sent and paid in fees, counterparties, runway and warnings. Built only from public Mirror Node data.",
      sampleTitle: "Free sample: the agent's own account",
      sampleNote:
        "Observed transfers, not accounting: the chain cannot tell revenue from funding. Every number can be checked on HashScan.",
      account: "Account",
      balance: "Balance",
      received: "Received",
      sent: "Sent",
      fees: "Fees paid",
      net: "Net",
      transactions: "Transactions analysed",
      generatedAt: "Generated {date}.",
      signals: "Signals",
      /** Shown instead of the gateway's English message when the code is known. */
      signalMessages: {
        no_activity: "No transactions found.",
        no_income: "The account received no HBAR in the analysed window.",
        fees_exceed_income: "Network fees paid exceed the HBAR received.",
        net_outflow: "More HBAR left the account than came in.",
        short_runway: "At the observed spending rate the balance lasts about {days} day(s).",
        runway_unknown: "Activity spans less than 3 days: too short to estimate a runway.",
        failed_transactions: "{failed} transaction(s) failed; their fees were still charged.",
      },
      noSignals: "No warnings.",
      buyTitle: "Get the report for any account",
      buyLead:
        "Pay over x402 and receive the JSON report. Invalid or unknown accounts are rejected before you are asked to pay.",
      price: "Price: {price}.",
      rawSample: "Raw sample JSON",
      docs: "Integration guide",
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
  cards: {
    /** Narrative roles of packages/collection, by their English label. */
    roles: {
      BOSS: "BOSS",
      ANALYST: "ANALYST",
      DEALER: "DEALER",
      ADVISOR: "ADVISOR",
      OPERATIONS: "OPERATIONS",
      NEGOTIATIONS: "NEGOTIATIONS",
      TIMING: "TIMING",
      TREASURY: "TREASURY",
      "RACE CONTROL": "RACE CONTROL",
      ODDS: "ODDS",
      HOSPITALITY: "HOSPITALITY",
      LOGISTICS: "LOGISTICS",
      COMMUNICATIONS: "COMMUNICATIONS",
      DEALS: "DEALS",
      DELIVERIES: "DELIVERIES",
      "GUEST RELATIONS": "GUEST RELATIONS",
      COMPLIANCE: "COMPLIANCE",
      STABLES: "STABLES",
      WARDROBE: "WARDROBE",
      "PROBLEM SOLVING": "PROBLEM SOLVING",
      EVENTS: "EVENTS",
      "FLOOR MANAGER": "FLOOR MANAGER",
      BROADCAST: "BROADCAST",
    },
    species: {
      Gorilla: "a gorilla",
      Owl: "an owl",
      Fox: "a fox",
      "African lioness": "an African lioness",
      "Black panther": "a black panther",
      Rhinoceros: "a rhinoceros",
      "European hare": "a European hare",
      Capybara: "a capybara",
      Zebra: "a zebra",
      "Nile crocodile": "a Nile crocodile",
      "Emperor penguin": "an emperor penguin",
      "Doberman pinscher": "a Doberman pinscher",
      "Giant anteater": "a giant anteater",
      "Bengal tiger": "a Bengal tiger",
      "Peregrine falcon": "a peregrine falcon",
      "Pink flamingo": "a pink flamingo",
      "Giant panda": "a giant panda",
      "Asian elephant": "an Asian elephant",
      "Ring-tailed lemur": "a ring-tailed lemur",
      "Striped hyena": "a striped hyena",
      "Red deer stag": "a red deer stag",
      "Brown bear": "a brown bear",
      "Scarlet macaw": "a scarlet macaw",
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
