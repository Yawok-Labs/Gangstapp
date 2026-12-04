import { gridToRuns } from "@/lib/pixel";

export interface PixelArtProps {
  rows: readonly string[];
  palette: Readonly<Record<string, string>>;
  className?: string;
  /** Accessible name. Without it the art is decorative and hidden from assistive tech. */
  title?: string;
}

/** Renders a character grid as crisp SVG pixel art. */
export function PixelArt({ rows, palette, className, title }: PixelArtProps) {
  const width = Math.max(...rows.map((row) => row.length));
  const runs = gridToRuns(rows, palette);

  return (
    <svg
      className={className}
      viewBox={`0 0 ${width} ${rows.length}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {runs.map((run) => (
        <rect
          key={`${run.x}-${run.y}`}
          x={run.x}
          y={run.y}
          width={run.width}
          height={1}
          fill={run.color}
        />
      ))}
    </svg>
  );
}
