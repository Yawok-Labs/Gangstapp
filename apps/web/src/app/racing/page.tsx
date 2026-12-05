import type { Metadata } from "next";

import { ComingSoon } from "@/components/page/ComingSoon";
import { PageShell } from "@/components/page/PageShell";
import { getDictionary } from "@/i18n";

const t = getDictionary();

export const metadata: Metadata = {
  title: `${t.pages.racing.title} — Gangstapp`,
  description: t.pages.racing.lead,
};

export default function RacingPage() {
  return (
    <PageShell t={t} active="racingRoom">
      <ComingSoon
        t={t.pages}
        title={t.pages.racing.title}
        lead={t.pages.racing.lead}
        items={t.pages.racing.items}
        status="planned"
      />
    </PageShell>
  );
}
