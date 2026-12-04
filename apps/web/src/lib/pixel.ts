/** A horizontal run of same-colored pixels, the unit pixel art is drawn with. */
export interface PixelRun {
  x: number;
  y: number;
  width: number;
  color: string;
}

/**
 * Converts a character grid into horizontal runs. Each character maps to a
 * color in `palette`; "." (or any unmapped char) is transparent. Merging runs
 * keeps the SVG small compared with one rect per pixel.
 */
export function gridToRuns(
  rows: readonly string[],
  palette: Readonly<Record<string, string>>,
): PixelRun[] {
  const runs: PixelRun[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const char = row.charAt(x);
      const color = palette[char];
      let end = x + 1;
      while (end < row.length && row.charAt(end) === char) end++;
      if (color) runs.push({ x, y, width: end - x, color });
      x = end;
    }
  });
  return runs;
}

export interface PixelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Rows of an ellipse snapped to a pixel grid of size `step`, so curves keep
 * hard stair-stepped edges instead of anti-aliased ones.
 */
export function pixelEllipse(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  step: number,
): PixelRect[] {
  const rects: PixelRect[] = [];
  for (let y = -ry; y < ry; y += step) {
    const mid = y + step / 2;
    const half = rx * Math.sqrt(Math.max(0, 1 - (mid * mid) / (ry * ry)));
    const snapped = Math.round(half / step) * step;
    if (snapped <= 0) continue;
    rects.push({ x: cx - snapped, y: cy + y, width: snapped * 2, height: step });
  }
  return rects;
}
