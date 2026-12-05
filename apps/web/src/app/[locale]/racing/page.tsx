import type { Metadata } from "next";

import { ComingSoon } from "@/components/page/ComingSoon";
import { PageShell } from "@/components/page/PageShell";
import { currentDictionary, pageMetadata } from "@/i18n/server";

const PATH = "/racing";

export function generateMetadata(): Promise<Metadata> {
  return pageMetadata(PATH, (t) => ({
    title: `${t.pages.racing.title} — Gangstapp`,
    description: t.pages.racing.lead,
  }));
}

export default async function RacingPage() {
  const t = await currentDictionary();
  return (
    <PageShell t={t} active="racingRoom" path={PATH}>
      <ComingSoon
        t={t}
        title={t.pages.racing.title}
        lead={t.pages.racing.lead}
        items={t.pages.racing.items}
        status="planned"
      />
    </PageShell>
  );
}
