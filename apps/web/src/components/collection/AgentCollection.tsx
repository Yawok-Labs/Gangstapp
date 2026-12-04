import Link from "next/link";

import { ArtSlot } from "@/components/art/ArtSlot";
import { PixelArt } from "@/components/pixel/PixelArt";
import { HBAR_COIN } from "@/components/pixel/sprites";
import type { ArtKey } from "@/config/art";
import { format, type Dictionary } from "@/i18n";
import { resolveArt } from "@/lib/art.server";
import type { AgentCard } from "@/mocks/landing";

import styles from "./AgentCollection.module.css";

const PORTRAITS: Record<AgentCard["id"], ArtKey> = {
  "the-don": "theDon",
  "the-accountant": "theAccountant",
  "the-broker": "theBroker",
};

export interface AgentCollectionProps {
  t: Dictionary["collection"];
  pendingLabel: string;
  agents: readonly AgentCard[];
  total: number;
}

export function AgentCollection({ t, pendingLabel, agents, total }: AgentCollectionProps) {
  return (
    <section
      className={styles.panel}
      aria-labelledby="agent-collection-title"
      id="agent-collection"
    >
      <header className={styles.header}>
        <h2 id="agent-collection-title" className={styles.title}>
          {t.title}
        </h2>
        {/* TODO(routes): /collection does not exist yet. */}
        <Link href="/collection" prefetch={false} className={styles.seeAll}>
          {format(t.seeAll, { count: total })}
          <span aria-hidden="true">{" →"}</span>
        </Link>
      </header>

      <ul className={styles.cards}>
        {agents.map((agent) => (
          <li key={agent.id} className={styles.card} data-featured={agent.featured}>
            <article className={styles.cardBody} aria-labelledby={`agent-${agent.id}`}>
              <div className={styles.portrait} data-backdrop={agent.backdrop}>
                <ArtSlot
                  art={resolveArt(PORTRAITS[agent.id])}
                  alt={agent.name}
                  pendingLabel={pendingLabel}
                  className={styles.portraitArt}
                  sizes="160px"
                />
              </div>
              <h3 id={`agent-${agent.id}`} className={styles.name}>
                {agent.name}
              </h3>
              <p className={styles.role}>
                <span data-tone={agent.roleTone}>{agent.role}</span>
                <span aria-hidden="true">{" • "}</span>
                <span className="sr-only">{", "}</span>
                <span>{agent.rating}</span>
              </p>
              {/* TODO(marketplace): open NFT detail / purchase flow (CLAUDE.md §4.1). Prices are not defined yet. */}
              <button
                type="button"
                className={styles.price}
                aria-label={`${agent.name}: ${t.priceLabel}`}
              >
                <span aria-hidden="true">{t.price}</span>
                <PixelArt
                  rows={HBAR_COIN.rows}
                  palette={HBAR_COIN.palette}
                  className={styles.hbar}
                />
              </button>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
