import type { ReactNode } from "react";

import { Navbar } from "@/components/navbar/Navbar";
import type { NavKey } from "@/config/navigation";
import type { Dictionary } from "@/i18n";

import styles from "./PageShell.module.css";

export interface PageShellProps {
  t: Dictionary;
  active?: NavKey;
  /** Path of the page without locale prefix, e.g. "/collection". */
  path: string;
  children: ReactNode;
}

/** Layout for every page except the landing stage: navbar, scrolling content, testnet notice. */
export function PageShell({ t, active, path, children }: PageShellProps) {
  return (
    <div className={styles.shell}>
      <Navbar t={t} active={active} path={path} />
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>
        <p>{t.pages.testnet}</p>
      </footer>
    </div>
  );
}
