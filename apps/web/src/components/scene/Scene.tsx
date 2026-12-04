import type { CSSProperties } from "react";

import { ArtSlot } from "@/components/art/ArtSlot";
import type { ArtKey } from "@/config/art";
import { format, type Dictionary } from "@/i18n";
import { resolveArt } from "@/lib/art.server";

import { SCENE } from "./geometry";
import styles from "./Scene.module.css";
import { SceneCanvas } from "./SceneCanvas";

interface Placement {
  key: ArtKey;
  x: number;
  y: number;
  width: number;
  height: number;
  alt: (t: Dictionary["art"]) => string;
  priority?: boolean;
}

/** Art positions in scene units, measured on the reference design. Back to front. */
const PLACEMENTS: readonly Placement[] = [
  { key: "racetrackBuilding", x: 735, y: 200, width: 420, height: 340, alt: (t) => t.racetrack },
  {
    key: "horse3",
    x: 545,
    y: 498,
    width: 215,
    height: 125,
    alt: (t) => format(t.horse, { number: 3 }),
  },
  {
    key: "horse1",
    x: 770,
    y: 503,
    width: 190,
    height: 120,
    alt: (t) => format(t.horse, { number: 1 }),
  },
  {
    key: "horse4",
    x: 975,
    y: 513,
    width: 150,
    height: 100,
    alt: (t) => format(t.horse, { number: 4 }),
  },
  {
    key: "bossDesk",
    x: 0,
    y: 400,
    width: 800,
    height: 423,
    alt: (t) => t.bossDesk,
    priority: true,
  },
];

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

export interface SceneProps {
  t: Dictionary["art"];
  className?: string;
}

/**
 * Background scene (code-drawn) plus the designer's illustrations on top.
 * On desktop it fills the stage behind the UI; on mobile it is a cropped
 * band showing The Don at his desk.
 */
export function Scene({ t, className }: SceneProps) {
  return (
    <div className={[styles.scene, className].filter(Boolean).join(" ")}>
      <SceneCanvas className={styles.canvas} />
      <div className={styles.art}>
        {PLACEMENTS.map((placement) => {
          const style: CSSProperties = {
            left: pct(placement.x, SCENE.artboardWidth),
            top: pct(placement.y, SCENE.height),
            width: pct(placement.width, SCENE.artboardWidth),
            height: pct(placement.height, SCENE.height),
          };
          return (
            <div
              key={placement.key}
              className={styles.placement}
              style={style}
              data-placement={placement.key}
            >
              <ArtSlot
                art={resolveArt(placement.key)}
                alt={placement.alt(t)}
                pendingLabel={t.pending}
                className={styles.slot}
                sizes="(min-width: 1024px) 50vw, 100vw"
                priority={placement.priority}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
