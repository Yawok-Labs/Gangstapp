"use client";

import { useEffect, useState } from "react";

export interface CountdownOptions {
  /** Restart from the initial value after reaching zero (demo mode). */
  loop?: boolean;
  /** Injectable clock for tests. */
  now?: () => number;
}

/**
 * Seconds remaining from `initialSeconds`, ticking once per second.
 * Derived from elapsed wall-clock time so it does not drift when the tab is throttled.
 * The first render returns `initialSeconds`, matching the server HTML.
 */
export function useCountdown(
  initialSeconds: number,
  { loop = false, now = Date.now }: CountdownOptions = {},
): number {
  const [remaining, setRemaining] = useState(initialSeconds);

  useEffect(() => {
    const startedAt = now();
    const cycle = initialSeconds + 1;

    const tick = () => {
      const elapsed = Math.floor((now() - startedAt) / 1000);
      const next = loop
        ? initialSeconds - (elapsed % cycle)
        : Math.max(0, initialSeconds - elapsed);
      setRemaining(next);
      if (!loop && next === 0) window.clearInterval(id);
    };

    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [initialSeconds, loop, now]);

  return remaining;
}
