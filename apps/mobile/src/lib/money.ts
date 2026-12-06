/**
 * Exact HBAR arithmetic: amounts travel as decimal strings ("0.06123675") and
 * are summed as integer tinybar (1 ℏ = 10^8). Never floats for money (CLAUDE.md §5).
 */
const TINYBAR_PER_HBAR = 100_000_000n;

export function toTinybar(hbar: string): bigint {
  const match = /^(-?)(\d+)(?:\.(\d{1,8}))?$/.exec(hbar.trim());
  if (!match) throw new Error(`not an HBAR amount: ${hbar}`);
  const [, sign, whole = "0", fraction = ""] = match;
  const value = BigInt(whole) * TINYBAR_PER_HBAR + BigInt(fraction.padEnd(8, "0"));
  return sign ? -value : value;
}

/** Tinybar → HBAR string with up to `maxDecimals` (trailing zeros trimmed, truncated toward zero). */
export function formatHbar(tinybar: bigint, maxDecimals = 8): string {
  const negative = tinybar < 0n;
  const abs = negative ? -tinybar : tinybar;
  const whole = abs / TINYBAR_PER_HBAR;
  const fraction = (abs % TINYBAR_PER_HBAR).toString().padStart(8, "0").slice(0, maxDecimals);
  const trimmed = fraction.replace(/0+$/, "");
  const wholeText = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const text = trimmed ? `${wholeText}.${trimmed}` : wholeText;
  return negative && (whole > 0n || trimmed) ? `−${text}` : text;
}

export function sumHbar(values: readonly string[]): bigint {
  return values.reduce((total, value) => total + toTinybar(value), 0n);
}
