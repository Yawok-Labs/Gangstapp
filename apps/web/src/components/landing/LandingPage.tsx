import { AgentCollection } from "@/components/collection/AgentCollection";
import { Hero } from "@/components/hero/Hero";
import { Navbar } from "@/components/navbar/Navbar";
import { RacingRoom } from "@/components/racing/RacingRoom";
import { Scene } from "@/components/scene/Scene";
import { Ticker } from "@/components/ticker/Ticker";
import { ACTIVE_NAV_KEY } from "@/config/navigation";
import { type Dictionary, localeOf, localePath, roleLabel } from "@/i18n";
import type { LiveCollection } from "@/lib/gateway.server";
import {
  SAMPLE_AGENT_TOTAL,
  SAMPLE_AGENTS,
  SAMPLE_CHIPS,
  SAMPLE_DEFAULT_PICK,
  SAMPLE_RACE,
  tickerItems,
} from "@/mocks/landing";

import styles from "./LandingPage.module.css";

export interface LandingPageProps {
  t: Dictionary;
  /** Live collection from the gateway; undefined when it is unavailable. */
  collection?: LiveCollection;
}

/**
 * Public landing. Desktop: one full-screen stage without scroll, every block
 * placed on the 1672×941 reference grid. Mobile/tablet: vertical flow in
 * reading order (nav → hero → scene → racing → collection → ticker).
 */
export function LandingPage({ t, collection }: LandingPageProps) {
  const locale = localeOf(t);
  const live = collection
    ? {
        priceHbar: collection.priceHbar,
        sold: new Set(collection.cards.filter((c) => c.status !== "available").map((c) => c.id)),
      }
    : undefined;
  const agents = SAMPLE_AGENTS.map((agent) => ({ ...agent, role: roleLabel(t, agent.role) }));
  return (
    <div className={styles.stage}>
      {/* The approved design highlights Racing Room on the landing; it is not the current page. */}
      <Navbar t={t} active={ACTIVE_NAV_KEY} activeIsCurrentPage={false} path="/" />

      <main className={styles.main}>
        <div className={styles.hero}>
          <Hero t={t.hero} locale={locale} />
        </div>
        <Scene t={t.art} className={styles.scene} />
        <div className={styles.racing}>
          <RacingRoom
            t={t.racing}
            race={SAMPLE_RACE}
            chips={SAMPLE_CHIPS}
            defaultPick={SAMPLE_DEFAULT_PICK}
            racingHref={localePath(locale, "/racing")}
          />
        </div>
        <div className={styles.collection}>
          <AgentCollection
            t={t.collection}
            pendingLabel={t.art.pending}
            agents={agents}
            total={SAMPLE_AGENT_TOTAL}
            locale={locale}
            {...(live ? { live } : {})}
          />
        </div>
      </main>

      <Ticker t={t.ticker} items={tickerItems(t.ticker.messages)} />
    </div>
  );
}
