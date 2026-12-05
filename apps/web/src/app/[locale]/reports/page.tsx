import type { Metadata } from "next";

import styles from "@/components/page/Content.module.css";
import { PageShell } from "@/components/page/PageShell";
import { ButtonLink } from "@/components/ui/Button";
import { format, localeOf, localePath } from "@/i18n";
import { currentDictionary, pageMetadata } from "@/i18n/server";
import { reportRequest } from "@/content/developerSnippets";
import { fetchReportSample, gatewayUrl } from "@/lib/gateway.server";

const PATH = "/reports";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(PATH, (t) => ({
    title: `${t.pages.reports.title} — Gangstapp`,
    description: t.pages.reports.lead,
  }));
}

export const revalidate = 60;

export default async function ReportsPage() {
  const t = await currentDictionary();
  const locale = localeOf(t);
  const r = t.pages.reports;
  const sample = await fetchReportSample();
  const base = gatewayUrl();
  const signalText = (signal: { code: string; message: string }) => {
    const template = (r.signalMessages as Record<string, string | undefined>)[signal.code];
    return template
      ? format(template, {
          days: sample?.runwayDays ?? "?",
          failed: sample?.failed ?? "?",
        })
      : signal.message;
  };
  const hbar = (value: string) => format(t.pages.live.hbar, { value });

  return (
    <PageShell t={t} active="reports" path={PATH}>
      <div className={styles.page}>
        <section className={styles.intro} aria-labelledby="page-title">
          <p className={styles.badge}>{t.pages.live.testnetBadge}</p>
          <h1 id="page-title" className={styles.title}>
            {r.title}
          </h1>
          <p className={styles.lead}>{r.lead}</p>
        </section>

        <section className={styles.panel} aria-labelledby="sample">
          <h2 id="sample" className={styles.h2}>
            {r.sampleTitle}
          </h2>
          {sample ? (
            <>
              <dl className={styles.stats}>
                <div className={styles.stat}>
                  <dt>{r.account}</dt>
                  <dd>
                    <a
                      href={`https://hashscan.io/testnet/account/${sample.account}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {sample.account}
                    </a>
                  </dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.balance}</dt>
                  <dd>{hbar(sample.balanceHbar)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.received}</dt>
                  <dd>{hbar(sample.receivedHbar)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.sent}</dt>
                  <dd>{hbar(sample.sentHbar)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.fees}</dt>
                  <dd>{hbar(sample.feesHbar)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.net}</dt>
                  <dd>{hbar(sample.netHbar)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{r.transactions}</dt>
                  <dd>{sample.transactions}</dd>
                </div>
              </dl>
              <h3 className={styles.h3}>{r.signals}</h3>
              {sample.signals.length > 0 ? (
                <ul className={`${styles.list} ${styles.bullets}`}>
                  {sample.signals.map((signal) => (
                    <li key={signal.code}>
                      <code className={styles.inline}>{signal.code}</code> {signalText(signal)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className={styles.text}>{r.noSignals}</p>
              )}
              <p className={styles.muted}>
                {format(r.generatedAt, { date: sample.generatedAt })} {r.sampleNote}
              </p>
            </>
          ) : (
            <p className={styles.notice} role="status">
              {base ? t.pages.live.unavailable : t.pages.live.notDeployed}
            </p>
          )}
        </section>

        <section className={styles.panel} aria-labelledby="buy">
          <h2 id="buy" className={styles.h2}>
            {r.buyTitle}
          </h2>
          <p className={styles.text}>
            {r.buyLead}
            {sample
              ? ` ${format(r.price, { price: format(t.pages.live.testHbar, { value: sample.priceHbar }) })}`
              : ""}
          </p>
          <pre className={styles.code}>
            <code>{reportRequest(base ?? "https://<gateway-url>")}</code>
          </pre>
          <div className={styles.actions}>
            <ButtonLink href={localePath(locale, "/developers#report")} className={styles.action}>
              {r.docs}
            </ButtonLink>
            {base ? (
              <a
                className={styles.text}
                href={`${base}/api/v1/reports/account-health/sample`}
                target="_blank"
                rel="noreferrer"
              >
                {r.rawSample}
              </a>
            ) : null}
          </div>
        </section>
      </div>
    </PageShell>
  );
}
