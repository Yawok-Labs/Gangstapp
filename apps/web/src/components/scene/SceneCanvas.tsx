import type { CSSProperties } from "react";

import { pixelEllipse } from "@/lib/pixel";

import {
  buildSkyline,
  buildSpecks,
  buildStars,
  SCENE,
  SCENE_MAX_X,
  type Building,
} from "./geometry";
import styles from "./Scene.module.css";

/* Scene data is deterministic, so it is computed once per server process. */

const HERO_CLEARANCE = (x: number) => (x > 40 && x < 590 ? 0.45 : 1);

const STARS = buildStars(108, 170, 400);

const FAR_SKYLINE = buildSkyline({
  seed: 21,
  baseY: 545,
  minHeight: 150,
  maxHeight: 420,
  minWidth: 44,
  maxWidth: 96,
  litRatio: 0.1,
  windowSize: 6,
  windowGap: 10,
  profile: HERO_CLEARANCE,
});

const MID_SKYLINE = buildSkyline({
  seed: 34,
  baseY: 545,
  minHeight: 110,
  maxHeight: 300,
  minWidth: 40,
  maxWidth: 88,
  litRatio: 0.22,
  windowSize: 8,
  windowGap: 10,
  profile: HERO_CLEARANCE,
});

const NEAR_SKYLINE = buildSkyline({
  seed: 55,
  baseY: 545,
  minHeight: 60,
  maxHeight: 170,
  minWidth: 52,
  maxWidth: 110,
  litRatio: 0.2,
  windowSize: 8,
  windowGap: 10,
  profile: (x) => (x < 90 ? 2.2 : 1),
});

const DIRT_SPECKS = buildSpecks(7, 260, { y: 566, height: 84 }, [
  "#c86840",
  "#a5523a",
  "#8a4030",
  "#5a2424",
]);
const GRASS_TUFTS = buildSpecks(9, 320, { y: 668, height: 52 }, ["#2e5a32", "#3f7a3c", "#16301f"]);

const SPARKLES = [
  { x: 968, y: 14 },
  { x: 742, y: 150 },
  { x: 28, y: 318 },
  { x: 1700, y: 110 },
  { x: -320, y: 70 },
  { x: 2240, y: 190 },
];

const CLOUDS = [
  { x: 640, y: 46, scale: 1 },
  { x: 1050, y: 126, scale: 0.8 },
  { x: 210, y: 18, scale: 0.7 },
  { x: 1640, y: 54, scale: 1 },
  { x: -420, y: 96, scale: 0.9 },
  { x: 2120, y: 36, scale: 1.1 },
];

/** Brand mark painted on the zeppelin: part of the illustration, not UI copy. */
const ZEPPELIN_MARK = "G";

const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);

function Skyline({
  buildings,
  fill,
  windowFill,
  windowSize,
  roof,
}: {
  buildings: Building[];
  fill: string;
  windowFill: string;
  windowSize: number;
  roof: string;
}) {
  return (
    <g>
      {buildings.map((b) => (
        <g key={`${b.x}`}>
          {b.antenna > 0 ? (
            <rect
              x={b.x + Math.floor(b.width / 2) - 2}
              y={b.y - b.antenna}
              width={4}
              height={b.antenna}
              fill={fill}
            />
          ) : null}
          <rect x={b.x} y={b.y} width={b.width} height={b.height} fill={fill} />
          <rect x={b.x} y={b.y} width={b.width} height={4} fill={roof} />
          {b.windows.map((w) => (
            <rect
              key={`${w.x}-${w.y}`}
              x={w.x}
              y={w.y}
              width={windowSize}
              height={windowSize}
              fill={windowFill}
            />
          ))}
        </g>
      ))}
    </g>
  );
}

function Cloud({ x, y, scale }: { x: number; y: number; scale: number }) {
  const s = (v: number) => Math.round(v * scale);
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={s(24)} y={0} width={s(56)} height={8} fill="#2f2672" />
      <rect x={s(8)} y={8} width={s(104)} height={8} fill="#2a2268" />
      <rect x={0} y={16} width={s(140)} height={8} fill="#241c5e" />
      <rect x={s(96)} y={4} width={s(28)} height={4} fill="#2f2672" />
    </g>
  );
}

function Zeppelin() {
  const outline = pixelEllipse(1035, 56, 96, 30, 4);
  const body = pixelEllipse(1035, 56, 92, 26, 4);
  return (
    <g className={styles.zeppelin}>
      <polygon points="1004,92 1056,92 1000,332 872,332" fill="#ffd88a" opacity={0.14} />
      <polygon points="1016,92 1046,92 984,332 920,332" fill="#ffe8b0" opacity={0.1} />
      {outline.map((r) => (
        <rect key={`o${r.y}`} {...r} fill="#e8781d" />
      ))}
      {body.map((r) => (
        <rect key={`b${r.y}`} {...r} fill="#1e2266" />
      ))}
      <rect x={963} y={38} width={132} height={6} fill="#2d3488" />
      <rect x={1112} y={30} width={24} height={8} fill="#e8781d" />
      <rect x={1120} y={22} width={20} height={8} fill="#e8781d" />
      <rect x={1112} y={74} width={24} height={8} fill="#e8781d" />
      <rect x={1120} y={82} width={20} height={8} fill="#e8781d" />
      <text x={1035} y={70} textAnchor="middle" className={styles.zeppelinLetter}>
        {ZEPPELIN_MARK}
      </text>
      <rect x={996} y={84} width={68} height={10} fill="#2a2a5a" />
      {range(1002, 1060, 10).map((x) => (
        <rect key={x} x={x} y={87} width={5} height={4} fill="#ffe08a" />
      ))}
    </g>
  );
}

function Moon() {
  return (
    <g>
      {pixelEllipse(862, 69, 40, 40, 4).map((r) => (
        <rect key={`g${r.y}`} {...r} fill="#fde6d8" opacity={0.07} />
      ))}
      {pixelEllipse(862, 69, 32, 32, 4).map((r) => (
        <rect key={`m${r.y}`} {...r} fill="#fde6d8" />
      ))}
      <rect x={846} y={54} width={8} height={8} fill="#e8c8c0" />
      <rect x={870} y={74} width={12} height={8} fill="#e8c8c0" />
      <rect x={854} y={86} width={8} height={4} fill="#e8c8c0" />
      <rect x={878} y={50} width={4} height={4} fill="#e8c8c0" />
    </g>
  );
}

export interface SceneCanvasProps {
  className?: string;
}

/** The night scene drawn in SVG: sky details, city, track and zeppelin. Decorative. */
export function SceneCanvas({ className }: SceneCanvasProps) {
  const left = SCENE.minX;
  const width = SCENE.width;

  return (
    <svg
      className={className}
      viewBox={`${left} 0 ${width} ${SCENE.height}`}
      preserveAspectRatio="xMidYMax meet"
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {/* Sky */}
      {STARS.map((star) => (
        <rect
          key={`${star.x}-${star.y}`}
          x={star.x}
          y={star.y}
          width={star.size}
          height={star.size}
          fill="#e8e8ff"
          className={star.twinkle ? styles.twinkle : undefined}
          style={star.twinkle ? ({ animationDelay: `${star.delay}s` } as CSSProperties) : undefined}
        />
      ))}
      {SPARKLES.map(({ x, y }) => (
        <g key={`${x}-${y}`} fill="#f2f0ff" className={styles.twinkle}>
          <rect x={x - 1} y={y - 6} width={2} height={12} />
          <rect x={x - 6} y={y - 1} width={12} height={2} />
        </g>
      ))}
      {CLOUDS.map((cloud) => (
        <Cloud key={`${cloud.x}-${cloud.y}`} {...cloud} />
      ))}
      <Moon />

      {/* City */}
      <Skyline
        buildings={FAR_SKYLINE}
        fill="#17134e"
        roof="#211a62"
        windowFill="#4a3a7a"
        windowSize={6}
      />
      <Skyline
        buildings={MID_SKYLINE}
        fill="#100e3c"
        roof="#1a1650"
        windowFill="#f2b04a"
        windowSize={8}
      />
      <Skyline
        buildings={NEAR_SKYLINE}
        fill="#0a0a2a"
        roof="#14123e"
        windowFill="#ffcf6a"
        windowSize={8}
      />

      <Zeppelin />

      {/* Grandstand annex behind the track */}
      <rect x={left} y={472} width={width} height={6} fill="#4a2470" />
      <rect x={left} y={478} width={width} height={67} fill="#1d1040" />
      {range(left, SCENE_MAX_X, 16).map((x) => (
        <rect key={`l1${x}`} x={x + 4} y={484} width={6} height={4} fill="#f7a732" />
      ))}
      {range(left, SCENE_MAX_X, 24).map((x) => (
        <rect key={`l2${x}`} x={x + 8} y={504} width={12} height={14} fill="#3a1d5e" />
      ))}
      {range(left, SCENE_MAX_X, 16).map((x) => (
        <rect key={`l3${x}`} x={x + 4} y={528} width={6} height={4} fill="#c86a2a" />
      ))}

      {/* Back fence */}
      <rect x={left} y={556} width={width} height={4} fill="#3a2440" />
      {range(left, SCENE_MAX_X, 48).map((x) => (
        <rect key={`bp${x}`} x={x} y={538} width={4} height={22} fill="#b9b3d0" />
      ))}
      <rect x={left} y={540} width={width} height={5} fill="#ebe7f5" />
      <rect x={left} y={551} width={width} height={4} fill="#d6d1e6" />

      {/* Dirt track */}
      <rect x={left} y={560} width={width} height={92} fill="#6a2c2c" />
      <rect x={left} y={560} width={width} height={6} fill="#4a2028" />
      <rect x={left} y={600} width={width} height={6} fill="#7a3830" />
      <rect x={left} y={632} width={width} height={4} fill="#5e2828" />
      {DIRT_SPECKS.map((s) => (
        <rect key={`d${s.x}-${s.y}`} x={s.x} y={s.y} width={s.size} height={3} fill={s.color} />
      ))}

      {/* Front fence */}
      <rect x={left} y={648} width={width} height={10} fill="#ebe7f5" />
      <rect x={left} y={658} width={width} height={4} fill="#9a94b8" />
      {range(left + 50, SCENE_MAX_X, 210).map((x) => (
        <g key={`fp${x}`}>
          <rect x={x} y={648} width={14} height={36} fill="#d8d3e8" />
          <rect x={x + 10} y={648} width={4} height={36} fill="#a9a3c2" />
        </g>
      ))}

      {/* Infield grass */}
      <rect x={left} y={662} width={width} height={62} fill="#1b3a26" />
      <rect x={left} y={662} width={width} height={6} fill="#122a1c" />
      {GRASS_TUFTS.map((s) => (
        <rect key={`g${s.x}-${s.y}`} x={s.x} y={s.y} width={3} height={s.size} fill={s.color} />
      ))}

      {/* Front stands */}
      <rect x={left} y={724} width={width} height={5} fill="#e8b04a" />
      <rect x={left} y={729} width={width} height={2} fill="#8a5a1a" />
      <rect x={left} y={731} width={width} height={92} fill="#1a0b2c" />
      {range(left, SCENE_MAX_X, 64).map((x) => (
        <g key={`fs${x}`}>
          <rect x={x} y={731} width={10} height={92} fill="#2a1238" />
          <rect x={x + 26} y={744} width={6} height={4} fill="#f7a732" />
          <rect x={x + 22} y={768} width={6} height={55} fill="#5a1626" />
          <rect x={x + 44} y={790} width={4} height={33} fill="#c84a2a" opacity={0.7} />
        </g>
      ))}
    </svg>
  );
}
