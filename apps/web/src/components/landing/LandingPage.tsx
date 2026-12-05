import { AgentCollection } from "@/components/collection/AgentCollection";
import { Hero } from "@/components/hero/Hero";
import { Navbar } from "@/components/navbar/Navbar";
import { RacingRoom } from "@/components/racing/RacingRoom";
import { Scene } from "@/components/scene/Scene";
import { Ticker } from "@/components/ticker/Ticker";
import { ACTIVE_NAV_KEY } from "@/config/navigation";
import type { Dictionary } from "@/i18n";
import {
  SAMPLE_AGENT_TOTAL,
  SAMPLE_AGENTS,
  SAMPLE_CHIPS,
  SAMPLE_DEFAULT_PICK,
  SAMPLE_RACE,
  SAMPLE_TICKER,
} from "@/mocks/landing";

import styles from "./LandingPage.module.css";

export interface LandingPageProps {
  t: Dictionary;
}

/**
 * Public landing. Desktop: one full-screen stage without scroll, every block
 * placed on the 1672×941 reference grid. Mobile/tablet: vertical flow in
 * reading order (nav → hero → scene → racing → collection → ticker).
 */
export function LandingPage({ t }: LandingPageProps) {
  return (
    <div className={styles.stage}>
      {/* The approved design highlights Racing Room on the landing; it is not the current page. */}
      <Navbar t={t} active={ACTIVE_NAV_KEY} activeIsCurrentPage={false} />

      <main className={styles.main}>
        <div className={styles.hero}>
          <Hero t={t.hero} />
        </div>
        <Scene t={t.art} className={styles.scene} />
        <div className={styles.racing}>
          <RacingRoom
            t={t.racing}
            race={SAMPLE_RACE}
            chips={SAMPLE_CHIPS}
            defaultPick={SAMPLE_DEFAULT_PICK}
          />
        </div>
        <div className={styles.collection}>
          <AgentCollection
            t={t.collection}
            pendingLabel={t.art.pending}
            agents={SAMPLE_AGENTS}
            total={SAMPLE_AGENT_TOTAL}
          />
        </div>
      </main>

      <Ticker t={t.ticker} items={SAMPLE_TICKER} />
    </div>
  );
}
