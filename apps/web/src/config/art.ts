/**
 * Central registry of the designer's illustrations. Components never hardcode
 * art paths: they reference a key here. If the file exists under public/, the
 * image renders; otherwise a labelled placeholder takes its place.
 *
 * All art is static (no sprite sheets or animation). How the files in public/art
 * were produced from the designer's sources is documented in docs/design/art-assets.md.
 */

export interface ArtAsset {
  /** Public path, served from apps/web/public. */
  src: `/art/${string}.${"png" | "webp"}`;
  /** Placement size in scene units (1 unit = 1px of the 1672×941 reference design). */
  width: number;
  height: number;
}

export const ART = {
  bossDesk: { src: "/art/hero/boss-desk.webp", width: 800, height: 440 },
  racetrackBuilding: { src: "/art/scene/racetrack-building.webp", width: 520, height: 296 },
  racehorses: { src: "/art/scene/racehorses.webp", width: 600, height: 113 },
  theDon: { src: "/art/agents/the-don.webp", width: 136, height: 136 },
  theAccountant: { src: "/art/agents/the-accountant.webp", width: 136, height: 136 },
  theBroker: { src: "/art/agents/the-broker.webp", width: 136, height: 136 },
  // Pending: the designer has not delivered the navbar logo yet.
  logoHat: { src: "/art/brand/logo-hat.png", width: 62, height: 38 },
} as const satisfies Record<string, ArtAsset>;

export type ArtKey = keyof typeof ART;
