import type { ReactNode } from "react";

import { Navbar } from "@/components/navbar/Navbar";
import type { NavKey } from "@/config/navigation";
import type { Dictionary } from "@/i18n";

import styles from "./PageShell.module.css";

export interface PageShellProps {
  t: Dictionary;
  active?: NavKey;
  children: ReactNode;
}

/** Layout for every page except the landing stage: navbar, scrolling content, testnet notice. */
export function PageShell({ t, active, children }: PageShellProps) {
  return (
    <div className={styles.shell}>
      <Navbar t={t} active={active} />
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <p>{t.pages.testnet}</p>
      </footer>
    </div>
  );
}
