import { PageShell } from "@/components/page/PageShell";
import { ButtonLink } from "@/components/ui/Button";
import { localeOf, localePath } from "@/i18n";
import { currentDictionary } from "@/i18n/server";

import styles from "./not-found.module.css";

export default async function NotFound() {
  const t = await currentDictionary();
  return (
    <PageShell t={t} path="/">
      <section className={styles.section}>
        <h1 className={styles.title}>{t.pages.notFound.title}</h1>
        <p className={styles.lead}>{t.pages.notFound.lead}</p>
        <ButtonLink href={localePath(localeOf(t), "/")} variant="outline" className={styles.back}>
          {t.pages.backHome}
        </ButtonLink>
      </section>
    </PageShell>
  );
}
