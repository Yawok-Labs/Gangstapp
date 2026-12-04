/**
 * Central registry of the designer's illustrations. Components never hardcode
 * art paths: they reference a key here. If the file exists under public/, the
 * image renders; otherwise a labelled placeholder takes its place.
 */

export interface SpriteSheet {
  /** Number of horizontal frames in the sheet. */
  frames: number;
  /** Playback speed in frames per second. */
  fps: number;
}

export interface ArtAsset {
  /** Public path, served from apps/web/public. */
  src: `/art/${string}.png`;
  /** Intrinsic size of one frame in reference pixels (1672×941 design). */
  width: number;
  height: number;
  /** Set when the designer delivers an animated sprite sheet. */
  sprite?: SpriteSheet;
}

export const ART = {
  bossDesk: { src: "/art/hero/boss-desk.png", width: 800, height: 423 },
  racetrackBuilding: { src: "/art/scene/racetrack-building.png", width: 420, height: 340 },
  // Sprite-ready: set `sprite: { frames, fps }` when animated sheets arrive.
  horse1: { src: "/art/scene/horse-1.png", width: 190, height: 120 },
  horse3: { src: "/art/scene/horse-3.png", width: 215, height: 125 },
  horse4: { src: "/art/scene/horse-4.png", width: 150, height: 100 },
  theDon: { src: "/art/agents/the-don.png", width: 136, height: 128 },
  theAccountant: { src: "/art/agents/the-accountant.png", width: 136, height: 128 },
  theBroker: { src: "/art/agents/the-broker.png", width: 136, height: 128 },
  logoHat: { src: "/art/brand/logo-hat.png", width: 62, height: 38 },
} as const satisfies Record<string, ArtAsset>;

export type ArtKey = keyof typeof ART;
