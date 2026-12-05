import { Fragment } from "react";

import { PixelArt } from "@/components/pixel/PixelArt";
import { AGENT_CARD, CHECKERED_FLAGS } from "@/components/pixel/sprites";
import { ButtonLink } from "@/components/ui/Button";
import { type Dictionary, type Locale, localePath } from "@/i18n";

import styles from "./Hero.module.css";

export interface HeroProps {
  t: Dictionary["hero"];
  locale: Locale;
}

export function Hero({ t, locale }: HeroProps) {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <p className={styles.tagline}>
        {t.tagline.map((item, index) => (
          <Fragment key={item}>
            {index > 0 ? <span className={styles.diamond} aria-hidden="true" /> : null}
            <span>{item}</span>
          </Fragment>
        ))}
      </p>

      <h1 id="hero-title" className={styles.title}>
        <span className={styles.titleLine}>{t.titleLine1}</span>
        <span className={`${styles.titleLine} ${styles.titleAccent}`}>
          {t.titleLine2Lead}
          <span className={styles.highlight}>
            {t.titleLine2Highlight}
            <svg
              className={styles.brush}
              viewBox="0 0 300 16"
              preserveAspectRatio="none"
              shapeRendering="crispEdges"
              aria-hidden="true"
            >
              <polygon
                points="0,9 8,6 40,4 120,2 210,2 270,3 300,6 296,9 250,10 160,11 80,12 30,13 6,13"
                fill="currentColor"
              />
            </svg>
          </span>
          {t.titleLine2Tail}
        </span>
      </h1>

      <p className={styles.body}>
        {t.bodyLead}
        <strong className={styles.brand}>{t.bodyBrand}</strong>
        {t.bodyTail}
      </p>

      <div className={styles.actions}>
        <ButtonLink
          href={localePath(locale, "/collection")}
          variant="primary"
          className={styles.cta}
          icon={
            <PixelArt
              rows={AGENT_CARD.rows}
              palette={AGENT_CARD.palette}
              className={styles.ctaIcon}
            />
          }
        >
          {t.ctaBuy}
        </ButtonLink>
        <ButtonLink
          href={localePath(locale, "/racing")}
          variant="secondary"
          className={`${styles.cta} ${styles.ctaRacing}`}
          icon={
            <PixelArt
              rows={CHECKERED_FLAGS.rows}
              palette={CHECKERED_FLAGS.palette}
              className={styles.ctaIcon}
            />
          }
        >
          {t.ctaRacing}
        </ButtonLink>
      </div>
    </section>
  );
}
