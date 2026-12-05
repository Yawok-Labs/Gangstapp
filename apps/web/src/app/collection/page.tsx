import type { Metadata } from "next";

import { ComingSoon } from "@/components/page/ComingSoon";
import { PageShell } from "@/components/page/PageShell";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export const metadata: Metadata = {
  title: `${t.pages.collection.title} — Gangstapp`,
  description: t.pages.collection.lead,
};

export default function CollectionPage() {
  return (
    <PageShell t={t} active="collection">
      <ComingSoon
        t={t.pages}
        title={t.pages.collection.title}
        lead={t.pages.collection.lead}
        items={t.pages.collection.items}
        status="inProgress"
      />
    </PageShell>
  );
}
