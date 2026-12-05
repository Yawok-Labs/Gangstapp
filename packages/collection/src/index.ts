/**
 * Gangstapp Agent Cards: an original NFT collection minted with the Hedera
 * Token Service (HTS) on testnet.
 *
 * This module is the single source of truth for the characters, the HIP-412
 * metadata the web serves for them and the order in which serials are minted.
 * It is a self-contained file (no relative imports) so both the Next.js web
 * app and the Node gateway can consume it as TypeScript source.
 *
 * The cards are collectibles only. Owning one gives no control over a
 * Gangstapp agent, no income and no membership (CLAUDE.md §4.1).
 */

export const COLLECTION = {
  name: "Gangstapp Agent Cards",
  symbol: "GANGCARD",
  /** Token memo on Hedera (max 100 bytes). */
  memo: "Gangstapp Agent Cards - testnet collectibles, no utility attached",
  description:
    "Original pixel-art characters from the Gangstapp underworld, a fictional agent economy on Hedera. Collectible only: a card grants no control over agents, no income and no membership.",
  creator: "Gangstapp",
} as const;

export type Crew = "The Family" | "The Night Crew";

export interface Character {
  /**
   * Card number. Each character is a 1 of 1 and is minted in number order, so
   * on Hedera serial === number (team decision, 2026-12-05).
   */
  number: number;
  /** Stable id: used in image paths and metadata URLs. Never rename. */
  id: string;
  name: string;
  /** Narrative role shown on the card (not an agent capability). */
  role: string;
  species: string;
  crew: Crew;
  /** DRAFT copy for the Night Crew, pending team review. */
  description: string;
}

export const CHARACTERS: readonly Character[] = [
  {
    number: 1,
    id: "the-don",
    name: "The Don",
    role: "BOSS",
    species: "Gorilla",
    crew: "The Family",
    description:
      "A gorilla in a pinstripe suit who runs the family from a leather armchair. Calm, patient and never in a hurry: he reads the numbers before anyone else does.",
  },
  {
    number: 2,
    id: "the-accountant",
    name: "The Accountant",
    role: "ANALYST",
    species: "Owl",
    crew: "The Family",
    description:
      "An owl in a top hat and blue glasses who keeps every ledger balanced. Trusts receipts, not promises.",
  },
  {
    number: 3,
    id: "the-broker",
    name: "The Broker",
    role: "DEALER",
    species: "Fox",
    crew: "The Family",
    description:
      "A fox in a purple waistcoat who always knows someone who knows someone. Closes deals with a smile.",
  },
  {
    number: 4,
    id: "the-consigliere",
    name: "The Consigliere",
    role: "ADVISOR",
    species: "African lioness",
    crew: "The Night Crew",
    description:
      "A lioness in a cream suit whose advice the Don never ignores. Speaks last, and is usually right.",
  },
  {
    number: 5,
    id: "the-night-manager",
    name: "The Night Manager",
    role: "OPERATIONS",
    species: "Black panther",
    crew: "The Night Crew",
    description:
      "A panther in a bow tie who keeps the racetrack running after dark. Nothing moves without him knowing.",
  },
  {
    number: 6,
    id: "the-union-rep",
    name: "The Union Rep",
    role: "NEGOTIATIONS",
    species: "Rhinoceros",
    crew: "The Night Crew",
    description:
      "A rhino in a flat cap who speaks for the stable hands. Hard to move once he has made up his mind.",
  },
  {
    number: 7,
    id: "the-timekeeper",
    name: "The Timekeeper",
    role: "TIMING",
    species: "European hare",
    crew: "The Night Crew",
    description:
      "A hare with a pocket watch on a gold chain. Every race starts and ends on her clock.",
  },
  {
    number: 8,
    id: "the-cashier",
    name: "The Cashier",
    role: "TREASURY",
    species: "Capybara",
    crew: "The Night Crew",
    description:
      "A capybara in round spectacles who counts every coin twice. Unflappable at the busiest window.",
  },
  {
    number: 9,
    id: "the-track-marshal",
    name: "The Track Marshal",
    role: "RACE CONTROL",
    species: "Zebra",
    crew: "The Night Crew",
    description: "A zebra in a braided uniform who keeps the track clear and the rules straight.",
  },
  {
    number: 10,
    id: "the-bookmaker",
    name: "The Bookmaker",
    role: "ODDS",
    species: "Nile crocodile",
    crew: "The Night Crew",
    description:
      "A crocodile in a striped suit who sets the odds with a patient grin. Never shows his hand.",
  },
  {
    number: 11,
    id: "the-usher",
    name: "The Usher",
    role: "HOSPITALITY",
    species: "Emperor penguin",
    crew: "The Night Crew",
    description: "A penguin in an orange bow tie who knows every box and every guest by name.",
  },
  {
    number: 12,
    id: "the-valet",
    name: "The Valet",
    role: "LOGISTICS",
    species: "Doberman pinscher",
    crew: "The Night Crew",
    description: "A doberman in a chauffeur's cap who parks the cars and remembers every plate.",
  },
  {
    number: 13,
    id: "the-switchboard",
    name: "The Switchboard",
    role: "COMMUNICATIONS",
    species: "Giant anteater",
    crew: "The Night Crew",
    description:
      "An anteater with a headset who connects every call in the family. Hears everything, repeats nothing.",
  },
  {
    number: 14,
    id: "the-negotiator",
    name: "The Negotiator",
    role: "DEALS",
    species: "Bengal tiger",
    crew: "The Night Crew",
    description: "A tiger in a silk cravat who turns a stalemate into a handshake.",
  },
  {
    number: 15,
    id: "the-courier",
    name: "The Courier",
    role: "DELIVERIES",
    species: "Peregrine falcon",
    crew: "The Night Crew",
    description:
      "A falcon in flying goggles who delivers the envelope before you knew you needed it.",
  },
  {
    number: 16,
    id: "the-hostess",
    name: "The Hostess",
    role: "GUEST RELATIONS",
    species: "Pink flamingo",
    crew: "The Night Crew",
    description:
      "A flamingo in pearls and green velvet who makes every guest feel like the guest of honour.",
  },
  {
    number: 17,
    id: "the-auditor",
    name: "The Auditor",
    role: "COMPLIANCE",
    species: "Giant panda",
    crew: "The Night Crew",
    description: "A panda in gold-rimmed glasses who checks the books nobody else wants to read.",
  },
  {
    number: 18,
    id: "the-steward",
    name: "The Steward",
    role: "STABLES",
    species: "Asian elephant",
    crew: "The Night Crew",
    description:
      "An elephant in a pinstripe waistcoat who looks after the horses and never forgets a name.",
  },
  {
    number: 19,
    id: "the-tailor",
    name: "The Tailor",
    role: "WARDROBE",
    species: "Ring-tailed lemur",
    crew: "The Night Crew",
    description:
      "A lemur with a tape measure who dresses the whole family, one perfect pinstripe at a time.",
  },
  {
    number: 20,
    id: "the-fixer",
    name: "The Fixer",
    role: "PROBLEM SOLVING",
    species: "Striped hyena",
    crew: "The Night Crew",
    description:
      "A hyena in an orange scarf who laughs off trouble and makes it disappear politely.",
  },
  {
    number: 21,
    id: "the-ringmaster",
    name: "The Ringmaster",
    role: "EVENTS",
    species: "Red deer stag",
    crew: "The Night Crew",
    description: "A stag in a navy suit who runs the big race nights from the parade ring.",
  },
  {
    number: 22,
    id: "the-pit-boss",
    name: "The Pit Boss",
    role: "FLOOR MANAGER",
    species: "Brown bear",
    crew: "The Night Crew",
    description: "A bear in a white fedora who watches the floor and keeps the games fair.",
  },
  {
    number: 23,
    id: "the-announcer",
    name: "The Announcer",
    role: "BROADCAST",
    species: "Scarlet macaw",
    crew: "The Night Crew",
    description: "A macaw with a golden microphone whose race calls echo across the grandstand.",
  },
];

/** Path of a character's portrait, served by the web app. */
export function imagePath(character: Pick<Character, "id">): string {
  return `/art/agents/${character.id}.webp`;
}

export function characterAttributes(character: Character) {
  return [
    { trait_type: "Crew", value: character.crew },
    { trait_type: "Role", value: character.role },
    { trait_type: "Species", value: character.species },
    { trait_type: "Number", value: `#${String(character.number).padStart(3, "0")}` },
  ];
}

export function findCharacter(id: string): Character | undefined {
  return CHARACTERS.find((character) => character.id === id);
}

export const MAX_SUPPLY = CHARACTERS.length;

/** HTS stores at most 100 bytes of metadata per serial. */
export const MAX_ONCHAIN_METADATA_BYTES = 100;

/** Path where the web app serves a character's HIP-412 metadata. */
export function metadataPath(characterId: string): string {
  return `/nft/metadata/${characterId}.json`;
}

/**
 * The on-chain metadata of a serial: the URL of its character's HIP-412 JSON.
 */
export function metadataUri(baseUrl: string, characterId: string): string {
  const url = new URL(metadataPath(characterId), baseUrl);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error(`Metadata base URL must use https, got ${baseUrl}`);
  }
  const uri = url.toString();
  if (new TextEncoder().encode(uri).length > MAX_ONCHAIN_METADATA_BYTES) {
    throw new Error(`Metadata URI exceeds ${MAX_ONCHAIN_METADATA_BYTES} bytes: ${uri}`);
  }
  return uri;
}

/** Character id encoded in an on-chain metadata URI, if it is one of ours. */
export function characterIdFromMetadataUri(uri: string): string | undefined {
  const match = /\/nft\/metadata\/([a-z0-9-]+)\.json$/.exec(uri);
  const id = match?.[1];
  return id && findCharacter(id) ? id : undefined;
}

export interface MintItem {
  /** Serial the item gets when the collection is minted in order from 1. */
  serial: number;
  characterId: string;
}

/** Deterministic mint order: card number order, so serial === number. */
export function mintPlan(): MintItem[] {
  return [...CHARACTERS]
    .sort((a, b) => a.number - b.number)
    .map((character) => ({ serial: character.number, characterId: character.id }));
}

/** Items still to mint, given how many serials the token already has. */
export function remainingMints(totalSupply: number): MintItem[] {
  if (!Number.isInteger(totalSupply) || totalSupply < 0) {
    throw new Error(`Invalid total supply: ${totalSupply}`);
  }
  if (totalSupply > MAX_SUPPLY) {
    throw new Error(`Token has ${totalSupply} serials, more than the plan's ${MAX_SUPPLY}`);
  }
  return mintPlan().slice(totalSupply);
}

/** Character minted as a given serial (1 of 1: serial === number). */
export function characterBySerial(serial: number): Character | undefined {
  return CHARACTERS.find((character) => character.number === serial);
}

/** HIP-412 metadata document for a character, with absolute URLs. */
export function hip412Metadata(character: Character, origin: string) {
  return {
    name: `${character.name} #${String(character.number).padStart(3, "0")}`,
    creator: COLLECTION.creator,
    description: `${character.description} ${COLLECTION.description}`,
    image: new URL(imagePath(character), origin).toString(),
    type: "image/webp",
    format: "HIP412@2.0.0",
    properties: {
      collection: COLLECTION.name,
      number: character.number,
      role: character.role,
      network: "hedera:testnet",
      utility: "none",
    },
    attributes: characterAttributes(character),
  };
}
