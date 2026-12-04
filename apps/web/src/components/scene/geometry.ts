import { randomInt, seededRandom } from "@/lib/seededRandom";

/**
 * Scene coordinate system: 1 unit = 1 pixel of the reference design, with
 * y = 0 just below the navbar. The canvas is wider than the 1672-wide artboard
 * so ultra-wide screens see more city instead of empty edges.
 */
export const SCENE = {
  minX: -800,
  width: 3272,
  height: 823,
  artboardWidth: 1672,
} as const;

export const SCENE_MAX_X = SCENE.minX + SCENE.width;

export interface Star {
  x: number;
  y: number;
  size: number;
  twinkle: boolean;
  /** Animation delay in seconds, so stars do not blink in unison. */
  delay: number;
}

export function buildStars(seed: number, count: number, maxY: number): Star[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    x: randomInt(random, SCENE.minX, SCENE_MAX_X),
    y: randomInt(random, 4, maxY),
    size: random() < 0.25 ? 3 : 2,
    twinkle: random() < 0.3,
    delay: Math.round(random() * 40) / 10,
  }));
}

export interface WindowLight {
  x: number;
  y: number;
}

export interface Building {
  x: number;
  y: number;
  width: number;
  height: number;
  windows: WindowLight[];
  antenna: number;
}

export interface SkylineOptions {
  seed: number;
  baseY: number;
  minHeight: number;
  maxHeight: number;
  minWidth: number;
  maxWidth: number;
  /** Probability that a window slot is lit. */
  litRatio: number;
  windowSize: number;
  windowGap: number;
  /** Height multiplier per x, to keep the sky clear behind the hero text. */
  profile?: (x: number) => number;
}

export function buildSkyline(options: SkylineOptions): Building[] {
  const random = seededRandom(options.seed);
  const profile = options.profile ?? (() => 1);
  const buildings: Building[] = [];
  let x = SCENE.minX;

  while (x < SCENE_MAX_X) {
    const width = snap(randomInt(random, options.minWidth, options.maxWidth), 4);
    const height = snap(
      randomInt(random, options.minHeight, options.maxHeight) * profile(x + width / 2),
      4,
    );
    const y = options.baseY - height;
    const windows: WindowLight[] = [];
    const pitch = options.windowSize + options.windowGap;

    for (let wy = y + 10; wy + options.windowSize < options.baseY - 8; wy += pitch) {
      for (let wx = x + 8; wx + options.windowSize < x + width - 6; wx += pitch) {
        if (random() < options.litRatio) windows.push({ x: wx, y: wy });
      }
    }

    buildings.push({
      x,
      y,
      width,
      height,
      windows,
      antenna: random() < 0.15 ? snap(randomInt(random, 16, 40), 4) : 0,
    });
    x += width + snap(randomInt(random, 0, 12), 4);
  }

  // The gap after the last building can leave the right edge uncovered.
  const last = buildings.at(-1);
  if (last && last.x + last.width < SCENE_MAX_X) last.width = SCENE_MAX_X - last.x;
  return buildings;
}

export interface Speck {
  x: number;
  y: number;
  size: number;
  color: string;
}

export function buildSpecks(
  seed: number,
  count: number,
  area: { y: number; height: number },
  colors: readonly string[],
): Speck[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => ({
    x: snap(randomInt(random, SCENE.minX, SCENE_MAX_X), 3),
    y: snap(randomInt(random, area.y, area.y + area.height), 3),
    size: random() < 0.3 ? 6 : 3,
    color: colors[randomInt(random, 0, colors.length - 1)] ?? colors[0] ?? "#fff",
  }));
}

/** Rounds to the pixel grid so shapes keep hard edges. */
export function snap(value: number, step: number): number {
  return Math.round(value / step) * step;
}
