import { Fragment } from "react";

import type { Dictionary } from "@/i18n";
import type { TickerItem } from "@/mocks/landing";

import styles from "./Ticker.module.css";

export interface TickerProps {
  t: Dictionary["ticker"];
  items: readonly TickerItem[];
}

/**
 * Static strip of updates. When they do not fit, the strip scrolls
 * horizontally (keyboard focusable, so it is reachable without a pointer).
 */
export function Ticker({ t, items }: TickerProps) {
  return (
    <section className={styles.ticker} aria-label={t.label}>
      <span className={styles.live}>{t.live}</span>
      {/* Focusable so keyboard users can scroll it (WCAG 2.1.1). */}
      <div className={styles.viewport} tabIndex={0}>
        <ul className={styles.run}>
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              {item.segments.map((segment, index) => (
                <Fragment key={segment.text}>
                  {index > 0 ? " " : null}
                  <span data-tone={segment.tone}>{segment.text}</span>
                </Fragment>
              ))}
              <span className={styles.diamond} aria-hidden="true" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
