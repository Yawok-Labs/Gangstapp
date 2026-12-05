import type { Metadata } from "next";

import { ComingSoon } from "@/components/page/ComingSoon";
import { PageShell } from "@/components/page/PageShell";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export const metadata: Metadata = {
  title: `${t.pages.reports.title} — Gangstapp`,
  description: t.pages.reports.lead,
};

export default function ReportsPage() {
  return (
    <PageShell t={t} active="reports">
      <ComingSoon
        t={t.pages}
        title={t.pages.reports.title}
        lead={t.pages.reports.lead}
        items={t.pages.reports.items}
        status="inProgress"
      />
    </PageShell>
  );
}
