import { Fragment } from "react";

import type { Dictionary } from "@/i18n";
import type { TickerItem } from "@/mocks/landing";

import styles from "./Ticker.module.css";

export interface TickerProps {
  t: Dictionary["ticker"];
  items: readonly TickerItem[];
}

function TickerRun({ items, hidden }: { items: readonly TickerItem[]; hidden?: boolean }) {
  return (
    <ul className={styles.run} aria-hidden={hidden || undefined}>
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
  );
}

/**
 * Infinite marquee. The content is rendered twice so the loop is seamless; the
 * copy is hidden from assistive tech. Under reduced motion it becomes a static,
 * horizontally scrollable strip.
 */
export function Ticker({ t, items }: TickerProps) {
  return (
    <section className={styles.ticker} aria-label={t.label}>
      <span className={styles.live}>{t.live}</span>
      <div className={styles.viewport}>
        <div className={styles.track}>
          <TickerRun items={items} />
          <TickerRun items={items} hidden />
        </div>
      </div>
    </section>
  );
}
