import type { Metadata } from "next";

import styles from "@/components/page/Content.module.css";
import { PageShell } from "@/components/page/PageShell";
import { format } from "@/i18n";
import { currentDictionary, pageMetadata } from "@/i18n/server";
import {
  AGENT_ACCOUNT,
  apiUrl,
  fetchLedger,
  HCS_LEDGER_TOPIC,
  type LedgerEntry,
} from "@/lib/ledger.server";

const PATH = "/ledger";
const ACCOUNT_URL = `https://hashscan.io/testnet/account/${AGENT_ACCOUNT}`;
const TOPIC_URL = `https://hashscan.io/testnet/topic/${HCS_LEDGER_TOPIC}`;

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(PATH, (t) => ({
    title: `${t.pages.ledger.title} — Gangstapp`,
    description: t.pages.ledger.lead,
  }));
}

export const revalidate = 30;

/** Outflows are shown negative, inflows positive. */
const OUTFLOW_KINDS = new Set(["expense", "refund", "withdrawal"]);

export default async function LedgerPage() {
  const t = await currentDictionary();
  const l = t.pages.ledger;
  const base = apiUrl();
  const ledger = await fetchLedger();
  const hbar = (value: string) => format(t.pages.live.hbar, { value });
  const signed = (entry: LedgerEntry) =>
    hbar(`${OUTFLOW_KINDS.has(entry.kind) ? "−" : "+"}${entry.hbar}`);
  const kindLabel = (category: string) =>
    (l.kinds as Record<string, string | undefined>)[category] ?? category;
  const tag = (entry: LedgerEntry) => {
    if (entry.kind !== "revenue") return entry.counterpartyIsTeam ? l.team : undefined;
    if (entry.roundTrip) return l.roundTrip;
    return entry.eligibleRevenue ? l.external : l.team;
  };

  return (
    <PageShell t={t} active="ledger" path={PATH}>
      <div className={styles.page}>
        <section className={styles.intro} aria-labelledby="page-title">
          <p className={styles.badge}>{t.pages.live.testnetBadge}</p>
          <h1 id="page-title" className={styles.title}>
            {l.title}
          </h1>
          <p className={styles.lead}>{l.lead}</p>
        </section>

        {!ledger ? (
          <section className={styles.panel}>
            <p className={styles.notice} role="status">
              {base ? t.pages.live.unavailable : l.apiMissing}
            </p>
          </section>
        ) : (
          <>
            <section className={styles.panel} aria-labelledby="summary">
              <h2 id="summary" className={styles.h2}>
                {l.summaryTitle}
              </h2>
              <dl className={styles.stats}>
                <div className={styles.stat}>
                  <dt>{l.revenueExternal}</dt>
                  <dd>{hbar(ledger.summary.revenue.external)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.revenueTeam}</dt>
                  <dd>{hbar(ledger.summary.revenue.team)}</dd>
                </div>
                {ledger.summary.sales.roundTrip > 0 ? (
                  <div className={styles.stat}>
                    <dt>{l.revenueRoundTrip}</dt>
                    <dd>{hbar(ledger.summary.revenue.roundTrip)}</dd>
                  </div>
                ) : null}
                <div className={styles.stat}>
                  <dt>{l.inference}</dt>
                  <dd>{hbar(ledger.summary.expenses.inference)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.operatingCosts}</dt>
                  <dd>{hbar(ledger.summary.expenses.operating)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.operatingProfit}</dt>
                  <dd>{hbar(ledger.summary.profit.operating)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.setup}</dt>
                  <dd>{hbar(ledger.summary.expenses.setup)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.funding}</dt>
                  <dd>{hbar(ledger.summary.capital.funding)}</dd>
                </div>
                <div className={styles.stat}>
                  <dt>{l.balance}</dt>
                  <dd>{hbar(ledger.summary.ledgerBalance)}</dd>
                </div>
              </dl>
              <p className={styles.muted}>
                {format(l.sales, {
                  total: ledger.summary.sales.total,
                  external: ledger.summary.sales.external,
                })}
                {" · "}
                {l.balanceCheck}{" "}
                <a href={ACCOUNT_URL} target="_blank" rel="noreferrer">
                  {`${l.checkLink} (${AGENT_ACCOUNT})`}
                </a>
              </p>
              <p className={styles.muted}>
                {l.hcs}{" "}
                <a href={TOPIC_URL} target="_blank" rel="noreferrer">
                  {HCS_LEDGER_TOPIC}
                </a>
              </p>
              <ul className={`${styles.list} ${styles.bullets}`}>
                {l.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            </section>

            <section className={styles.panel} aria-labelledby="entries">
              <h2 id="entries" className={styles.h2}>
                {l.entriesTitle}
              </h2>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th scope="col">{l.when}</th>
                      <th scope="col">{l.what}</th>
                      <th scope="col">{l.amount}</th>
                      <th scope="col">{l.counterparty}</th>
                      <th scope="col">{l.proof}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.entries.map((entry) => {
                      const label = tag(entry);
                      return (
                        <tr key={`${entry.transactionId}/${entry.leg}`}>
                          <td>{entry.consensusAt.slice(0, 16).replace("T", " ")}</td>
                          <td>
                            {kindLabel(entry.category)}
                            {entry.memo ? (
                              <span className={styles.muted}> · {entry.memo}</span>
                            ) : null}
                          </td>
                          <td>{signed(entry)}</td>
                          <td>
                            {entry.counterparty ?? "—"}
                            {label ? <span className={styles.muted}>{` (${label})`}</span> : null}
                          </td>
                          <td>
                            <a href={entry.hashscanUrl} target="_blank" rel="noreferrer">
                              {l.hashscan}
                            </a>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className={styles.muted}>
                {ledger.summary.syncedAt
                  ? `${format(l.syncedAt, { date: ledger.summary.syncedAt })} `
                  : ""}
                {base ? (
                  <a
                    href={`${base}/api/v1/agents/${AGENT_ACCOUNT}/ledger/summary`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {l.api}
                  </a>
                ) : null}
              </p>
            </section>
          </>
        )}
      </div>
    </PageShell>
  );
}
