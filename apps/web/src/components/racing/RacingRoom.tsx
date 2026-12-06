"use client";

import { useId, useState } from "react";

import { PixelArt } from "@/components/pixel/PixelArt";
import { horseHead, TREND } from "@/components/pixel/sprites";
import { ButtonLink } from "@/components/ui/Button";
import { format, type Dictionary } from "@/i18n";
import { formatCountdown, formatDistance, formatOdds } from "@/lib/format";
import type { ChipValue, Race } from "@/mocks/landing";

import styles from "./RacingRoom.module.css";
import { useCountdown } from "./useCountdown";

export interface RacingRoomProps {
  t: Dictionary["racing"];
  race: Race;
  chips: readonly ChipValue[];
  defaultPick: number;
  /** Racing Room page (picks are not open yet: the button goes there). */
  racingHref: string;
}

/**
 * Race card with a free, simulated pick. Chips are demo points with no value
 * (CLAUDE.md §4.2); nothing here moves money.
 */
export function RacingRoom({ t, race, chips, defaultPick, racingHref }: RacingRoomProps) {
  const [pick, setPick] = useState(defaultPick);
  const [chip, setChip] = useState<ChipValue | undefined>(chips[0]);
  const remaining = useCountdown(race.startsInSeconds, { loop: true });
  const ids = useId();

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <section className={styles.panel} aria-labelledby={`${ids}-title`} id="racing-room">
      <header className={styles.header}>
        <div>
          <h2 id={`${ids}-title`} className={styles.title}>
            {t.title}
          </h2>
          <p className={styles.raceLine}>
            {format(t.raceLine, {
              number: race.number,
              name: race.name,
              distance: formatDistance(race.distanceMeters),
            })}
          </p>
        </div>
        <div className={styles.countdown}>
          <span className={styles.countdownLabel}>{t.startsIn}</span>
          <time
            className={styles.countdownValue}
            role="timer"
            dateTime={`PT${minutes}M${seconds}S`}
            aria-label={format(t.countdownLabel, { minutes, seconds })}
          >
            {formatCountdown(remaining)}
          </time>
        </div>
      </header>

      <fieldset className={styles.runners}>
        <legend className="sr-only">{t.runnersLegend}</legend>
        {race.runners.map((runner) => {
          const head = horseHead(runner.coat);
          const trend = TREND[runner.trend];
          return (
            <label
              key={runner.number}
              className={styles.runner}
              data-selected={runner.number === pick}
            >
              <input
                type="radio"
                name={`${ids}-runner`}
                value={runner.number}
                checked={runner.number === pick}
                onChange={() => setPick(runner.number)}
                className="sr-only"
              />
              <span className={styles.lane} data-lane={runner.lane} aria-hidden="true">
                {runner.number}
              </span>
              <PixelArt rows={head.rows} palette={head.palette} className={styles.head} />
              <span className={styles.name}>
                <span className="sr-only">{`#${runner.number} `}</span>
                {runner.name}
              </span>
              <PixelArt
                rows={trend.rows}
                palette={trend.palette}
                className={styles.trend}
                title={t.trend[runner.trend]}
              />
              <span className={styles.odds}>{formatOdds(runner.odds)}</span>
            </label>
          );
        })}
      </fieldset>

      <div className={styles.betting}>
        <fieldset className={styles.chips}>
          <legend className="sr-only">{t.chipsLegend}</legend>
          {chips.map((value) => (
            <label
              key={value}
              className={styles.chip}
              data-value={value}
              data-selected={value === chip}
              title={format(t.chipLabel, { value })}
            >
              <input
                type="radio"
                name={`${ids}-chip`}
                value={value}
                checked={value === chip}
                onChange={() => setChip(value)}
                className="sr-only"
              />
              <span className="sr-only">{format(t.chipLabel, { value })}</span>
              <span className={styles.chipValue} aria-hidden="true">
                {value}
              </span>
            </label>
          ))}
        </fieldset>

        {/* TODO(racing): submit a free simulated prediction (POST /races/{id}/predictions).
            Until then the button says so and leads to the Racing Room page. */}
        <ButtonLink
          href={racingHref}
          variant="primary"
          className={styles.pick}
          aria-label={t.pickLabel}
          icon={
            <PixelArt
              rows={horseHead("black").rows}
              palette={horseHead("black").palette}
              className={styles.pickIcon}
            />
          }
        >
          {t.pick}
        </ButtonLink>
      </div>

      <p id={`${ids}-simulated`} className={styles.simulated}>
        {t.simulated}
      </p>

      <ul className={styles.footer}>
        {t.footer.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
