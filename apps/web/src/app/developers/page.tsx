import type { Metadata } from "next";

import { ComingSoon } from "@/components/page/ComingSoon";
import { PageShell } from "@/components/page/PageShell";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export const metadata: Metadata = {
  title: `${t.pages.developers.title} — Gangstapp`,
  description: t.pages.developers.lead,
};

export default function DevelopersPage() {
  return (
    <PageShell t={t} active="developers">
      <ComingSoon
        t={t.pages}
        title={t.pages.developers.title}
        lead={t.pages.developers.lead}
        items={t.pages.developers.items}
        status="inProgress"
      />
    </PageShell>
  );
}
