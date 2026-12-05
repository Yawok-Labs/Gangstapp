import type { Metadata } from "next";

import { CardGrid } from "@/components/catalog/CardGrid";
import styles from "@/components/page/Content.module.css";
import { PageShell } from "@/components/page/PageShell";
import { ButtonLink } from "@/components/ui/Button";
import { format, getDictionary } from "@/i18n";
import { fetchCollection, gatewayUrl } from "@/lib/gateway.server";

const t = getDictionary();

export const metadata: Metadata = {
  title: `${t.pages.collection.title} — Gangstapp`,
  description: t.pages.collection.lead,
};

/** Availability changes with every sale: re-read the gateway at most every 15 s. */
export const revalidate = 15;

export default async function CollectionPage() {
  const c = t.pages.collection;
  const live = await fetchCollection();

  return (
    <PageShell t={t} active="collection">
      <div className={styles.page}>
        <section className={styles.intro} aria-labelledby="page-title">
          <p className={styles.badge}>{t.pages.live.testnetBadge}</p>
          <h1 id="page-title" className={styles.title}>
            {c.title}
          </h1>
          <p className={styles.lead}>{c.lead}</p>
        </section>

        {live ? (
          <dl className={styles.stats}>
            <div className={styles.stat}>
              <dt>{c.price}</dt>
              <dd>{format(t.pages.live.testHbar, { value: live.priceHbar })}</dd>
            </div>
            <div className={styles.stat}>
              <dt>{c.available}</dt>
              <dd>
                {live.supply.available} / {live.supply.total}
              </dd>
            </div>
            <div className={styles.stat}>
              <dt>{c.token}</dt>
              <dd>
                <a href={live.hashscanUrl} target="_blank" rel="noreferrer">
                  {live.tokenId}
                </a>
              </dd>
            </div>
            <div className={styles.stat}>
              <dt>{c.seller}</dt>
              <dd>
                <a
                  href={`https://hashscan.io/testnet/account/${live.seller}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {live.seller}
                </a>
              </dd>
            </div>
          </dl>
        ) : (
          <p className={styles.notice} role="status">
            {gatewayUrl() ? t.pages.live.unavailable : t.pages.live.notDeployed}
          </p>
        )}

        <div className={styles.actions}>
          <ButtonLink href="/developers#buy-a-card" className={styles.action}>
            {c.howToBuy}
          </ButtonLink>
        </div>
        <p className={styles.muted}>{c.collectible}</p>

        <CardGrid t={c} {...(live ? { live: live.cards } : {})} />
      </div>
    </PageShell>
  );
}
