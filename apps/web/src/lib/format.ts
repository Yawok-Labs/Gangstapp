import type { Odds } from "@/mocks/landing";

/** "5/2" style fractional odds. */
export function formatOdds({ numerator, denominator }: Odds): string {
  return `${numerator}/${denominator}`;
}

/** "04:12" from a number of seconds (clamped at 0). */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

/** "1,200m" using English digit grouping. */
export function formatDistance(meters: number, locale = "en-US"): string {
  return `${new Intl.NumberFormat(locale).format(meters)}m`;
}
