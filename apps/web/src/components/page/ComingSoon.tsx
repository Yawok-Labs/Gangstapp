import { ButtonLink } from "@/components/ui/Button";
import { type Dictionary, localeOf, localePath } from "@/i18n";

import styles from "./ComingSoon.module.css";

export type ComingSoonStatus = "inProgress" | "planned";

export interface ComingSoonProps {
  t: Dictionary;
  title: string;
  lead: string;
  items: readonly string[];
  status: ComingSoonStatus;
}

/** Honest placeholder for a section that is not built yet: what it is and what will be here. */
export function ComingSoon({ t: dictionary, title, lead, items, status }: ComingSoonProps) {
  const t = dictionary.pages;
  return (
    <section className={styles.section} aria-labelledby="page-title">
      <p className={styles.status} data-status={status}>
        {status === "inProgress" ? t.statusInProgress : t.statusPlanned}
      </p>
      <h1 id="page-title" className={styles.title}>
        {title}
      </h1>
      <p className={styles.lead}>{lead}</p>

      <h2 className={styles.subtitle}>{t.upcoming}</h2>
      <ul className={styles.items}>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <ButtonLink
        href={localePath(localeOf(dictionary), "/")}
        variant="outline"
        className={styles.back}
      >
        {t.backHome}
      </ButtonLink>
    </section>
  );
}
