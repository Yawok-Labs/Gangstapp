import type { Metadata } from "next";

import styles from "@/components/page/Content.module.css";
import { PageShell } from "@/components/page/PageShell";
import { RichText } from "@/components/page/RichText";
import {
  associateSnippet,
  buySnippet,
  checkSnippet,
  reportSnippet,
} from "@/content/developerSnippets";
import { format } from "@/i18n";
import { currentDictionary, pageMetadata } from "@/i18n/server";
import { fetchCollection, fetchReportSample, gatewayUrl } from "@/lib/gateway.server";

const PATH = "/developers";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(PATH, (t) => ({
    title: `${t.pages.developers.title} — Gangstapp`,
    description: t.pages.developers.lead,
  }));
}

export const revalidate = 60;

const REPO = "https://github.com/Yawok-Labs/Gangstapp/blob/main";
const PLACEHOLDER_URL = "https://<gateway-url>";
const PLACEHOLDER_TOKEN = "<TOKEN_ID>";

function Code({ children }: { children: string }) {
  return (
    <pre className={styles.code}>
      <code>{children}</code>
    </pre>
  );
}

export default async function DevelopersPage() {
  const t = await currentDictionary();
  const d = t.pages.developers;
  const s = d.services;
  const [collection, sample] = await Promise.all([fetchCollection(), fetchReportSample()]);
  const live = gatewayUrl();
  const base = live ?? PLACEHOLDER_URL;
  const token = collection?.tokenId ?? PLACEHOLDER_TOKEN;
  const testHbar = (value: string) => format(t.pages.live.testHbar, { value });
  const withRepo = (text: string) => format(text, { repo: REPO, token });

  const services = [
    { route: "GET /api/v1/nft/collection", price: s.free, purpose: s.collection },
    {
      route: "GET /api/v1/nft/cards/{serial}/eligibility?buyer=0.0.x",
      price: s.free,
      purpose: s.eligibility,
    },
    {
      route: "POST /api/v1/nft/cards/{serial}/purchase",
      price: collection ? testHbar(collection.priceHbar) : s.cardPriceFallback,
      purpose: s.purchase,
    },
    { route: "GET /api/v1/nft/orders/{id}", price: s.free, purpose: s.order },
    { route: "GET /api/v1/reports/account-health/sample", price: s.free, purpose: s.sample },
    {
      route: "GET /api/v1/reports/account-health?account=0.0.x",
      price: sample ? testHbar(sample.priceHbar) : s.reportPriceFallback,
      purpose: s.report,
    },
  ];

  return (
    <PageShell t={t} active="developers" path={PATH}>
      <div className={styles.page}>
        <section className={styles.intro} aria-labelledby="page-title">
          <p className={styles.badge}>{t.pages.live.testnetBadge}</p>
          <h1 id="page-title" className={styles.title}>
            {d.title}
          </h1>
          <p className={styles.lead}>{d.lead}</p>
          <p className={styles.text}>
            <RichText text={format(d.baseUrl, { url: base })} />
          </p>
          {live ? null : (
            <p className={styles.notice} role="status">
              {t.pages.live.notDeployed}
            </p>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="services">
          <h2 id="services" className={styles.h2}>
            {s.title}
          </h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">{s.endpoint}</th>
                  <th scope="col">{s.price}</th>
                  <th scope="col">{s.purpose}</th>
                </tr>
              </thead>
              <tbody>
                {services.map((service) => (
                  <tr key={service.route}>
                    <td>
                      <code className={styles.inline}>{service.route}</code>
                    </td>
                    <td>{service.price}</td>
                    <td>{service.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.muted}>{s.note}</p>
        </section>

        <section className={styles.panel} aria-labelledby="x402">
          <h2 id="x402" className={styles.h2}>
            {d.x402.title}
          </h2>
          <ol className={styles.list}>
            {d.x402.steps.map((step) => (
              <li key={step}>
                <RichText text={step} />
              </li>
            ))}
          </ol>
          <h3 className={styles.h3}>{d.x402.guaranteesTitle}</h3>
          <ul className={`${styles.list} ${styles.bullets}`}>
            {d.x402.guarantees.map((item) => (
              <li key={item}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        </section>

        <section className={styles.panel} aria-labelledby="buy-a-card-title" id="buy-a-card">
          <h2 id="buy-a-card-title" className={styles.h2}>
            {d.buy.title}
          </h2>
          <ol className={styles.list}>
            {d.buy.steps.map((step) => (
              <li key={step}>
                <RichText text={withRepo(step)} />
              </li>
            ))}
          </ol>
          <h3 className={styles.h3}>{d.buy.associate}</h3>
          <Code>{associateSnippet(token)}</Code>
          <h3 className={styles.h3}>{d.buy.check}</h3>
          <Code>{checkSnippet(base)}</Code>
          <h3 className={styles.h3}>{d.buy.pay}</h3>
          <Code>{buySnippet(base)}</Code>
          <p className={styles.muted}>
            <RichText text={withRepo(d.buy.reference)} />
          </p>
        </section>

        <section className={styles.panel} aria-labelledby="report-title" id="report">
          <h2 id="report-title" className={styles.h2}>
            {d.report.title}
          </h2>
          <p className={styles.text}>
            <RichText text={d.report.text} />
          </p>
          <Code>{reportSnippet(base)}</Code>
          <p className={styles.muted}>
            <RichText text={withRepo(d.report.fields)} />
          </p>
        </section>

        <section className={styles.panel} aria-labelledby="more">
          <h2 id="more" className={styles.h2}>
            {d.more.title}
          </h2>
          <ul className={`${styles.list} ${styles.bullets}`}>
            {d.more.items.map((item) => (
              <li key={item}>
                <RichText text={withRepo(item)} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </PageShell>
  );
}
