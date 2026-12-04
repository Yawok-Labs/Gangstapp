"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";

import { Button } from "@/components/ui/Button";

import styles from "./Navbar.module.css";

export interface NavMenuLink {
  href: string;
  label: string;
  active: boolean;
}

export interface NavMenuProps {
  links: readonly NavMenuLink[];
  navLabel: string;
  network: string;
  networkLabel: string;
  connectWallet: string;
  openMenu: string;
  closeMenu: string;
}

/**
 * Navigation links and wallet actions. Inline on desktop; behind a hamburger
 * toggle on small screens (the toggle is hidden by CSS on desktop).
 */
export function NavMenu({
  links,
  navLabel,
  network,
  networkLabel,
  connectWallet,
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
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className={styles.actions}>
          <span className={styles.network} title={networkLabel}>
            <span className="sr-only">{networkLabel}</span>
            <span aria-hidden="true">{network}</span>
          </span>
          {/* TODO(wallet): open the Hedera WalletConnect flow (CLAUDE.md §8). */}
          <Button variant="primary" className={styles.connect}>
            {connectWallet}
          </Button>
        </div>
      </div>
    </>
  );
}
