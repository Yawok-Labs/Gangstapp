import type { CSSProperties } from "react";

import { ArtSlot } from "@/components/art/ArtSlot";
import { ART, type ArtKey } from "@/config/art";
import type { Dictionary } from "@/i18n";
import { resolveArt } from "@/lib/art.server";

import { SCENE } from "./geometry";
import styles from "./Scene.module.css";
import { SceneCanvas } from "./SceneCanvas";

interface Placement {
  key: ArtKey;
  /** Top-left corner in scene units; the size comes from the art registry. */
  x: number;
  y: number;
  alt: (t: Dictionary["art"]) => string;
  priority?: boolean;
}

/** Art positions in scene units, measured on the reference design. Back to front. */
const PLACEMENTS: readonly Placement[] = [
  { key: "racetrackBuilding", x: 725, y: 222, alt: (t) => t.racetrack },
  { key: "racehorses", x: 540, y: 492, alt: (t) => t.racehorses },
  { key: "bossDesk", x: 0, y: 383, alt: (t) => t.bossDesk, priority: true },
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
            width: pct(ART[placement.key].width, SCENE.artboardWidth),
            height: pct(ART[placement.key].height, SCENE.height),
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
