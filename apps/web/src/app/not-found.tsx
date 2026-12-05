import { PageShell } from "@/components/page/PageShell";
import { ButtonLink } from "@/components/ui/Button";
import { getDictionary } from "@/i18n";

import styles from "./not-found.module.css";

const t = getDictionary();

export default function NotFound() {
  return (
    <PageShell t={t}>
      <section className={styles.section}>
        <h1 className={styles.title}>{t.pages.notFound.title}</h1>
        <p className={styles.lead}>{t.pages.notFound.lead}</p>
        <ButtonLink href="/" variant="outline" className={styles.back}>
          {t.pages.backHome}
        </ButtonLink>
      </section>
    </PageShell>
  );
}
