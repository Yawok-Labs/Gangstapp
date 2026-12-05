"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/Button";

import styles from "./Navbar.module.css";

export interface NavMenuLink {
  href: string;
  label: string;
  /** Highlighted in the design. */
  active: boolean;
  /** The page being viewed. */
  current: boolean;
}

export interface LanguageLink {
  href: string;
  /** Visible label, e.g. "ES". */
  label: string;
  /** Accessible name in the target language, e.g. "Ver en español". */
  ariaLabel: string;
  hrefLang: string;
}

export interface NavMenuProps {
  links: readonly NavMenuLink[];
  language: LanguageLink;
  navLabel: string;
  network: string;
  networkLabel: string;
  connectWallet: string;
  /** Explains why the wallet button is disabled. */
  connectWalletSoon: string;
  openMenu: string;
  closeMenu: string;
}

/**
 * Navigation links and wallet actions. Inline on desktop; behind a hamburger
 * toggle on small screens (the toggle is hidden by CSS on desktop).
 */
export function NavMenu({
  links,
  language,
  navLabel,
  network,
  networkLabel,
  connectWallet,
  connectWalletSoon,
  openMenu,
  closeMenu,
}: NavMenuProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? closeMenu : openMenu}
        onClick={() => setOpen((value) => !value)}
      >
        <span className={styles.toggleBars} data-open={open} aria-hidden="true" />
      </button>

      <div id={panelId} className={styles.panel} data-open={open}>
        <nav aria-label={navLabel}>
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  prefetch={false}
                  className={styles.link}
                  data-active={link.active}
                  aria-current={link.current ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.actions}>
          <Link
            href={language.href}
            prefetch={false}
            hrefLang={language.hrefLang}
            lang={language.hrefLang}
            className={styles.language}
            aria-label={language.ariaLabel}
            title={language.ariaLabel}
          >
            {language.label}
          </Link>
          <span className={styles.network} title={networkLabel}>
            <span className="sr-only">{networkLabel}</span>
            <span aria-hidden="true">{network}</span>
          </span>
          {/* Wallet login (CLAUDE.md §8) is not built yet: say so instead of a dead button. */}
          <Button
            variant="primary"
            className={styles.connect}
            disabled
            title={connectWalletSoon}
            aria-describedby={`${panelId}-wallet-soon`}
          >
            {connectWallet}
          </Button>
          <span id={`${panelId}-wallet-soon`} className="sr-only">
            {connectWalletSoon}
          </span>
        </div>
      </div>
    </>
  );
}
