import Link from "next/link";

import { ArtSlot } from "@/components/art/ArtSlot";
import { PixelArt } from "@/components/pixel/PixelArt";
import { HAT_LOGO, ORNAMENT } from "@/components/pixel/sprites";
import { NAV_ITEMS, type NavKey } from "@/config/navigation";
import { type Dictionary, localeOf, localePath, otherLocale } from "@/i18n";
import { resolveArt } from "@/lib/art.server";

import styles from "./Navbar.module.css";
import { NavMenu } from "./NavMenu";

export interface NavbarProps {
  t: Dictionary;
  /** Section shown as selected. */
  active?: NavKey;
  /** True when `active` is the page being viewed (sets aria-current). */
  activeIsCurrentPage?: boolean;
  /** Path of the current page without locale prefix (for the language switcher). */
  path?: string;
}

export function Navbar({ t, active, activeIsCurrentPage = true, path = "/" }: NavbarProps) {
  const logoArt = resolveArt("logoHat");
  const locale = localeOf(t);
  const target = otherLocale(locale);
  const links = NAV_ITEMS.map((item) => ({
    href: localePath(locale, item.href),
    label: t.nav.links[item.key],
    active: item.key === active,
    current: activeIsCurrentPage && item.key === active,
  }));

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href={localePath(locale, "/")} className={styles.brand} aria-label={t.nav.home}>
          {logoArt.available ? (
            <ArtSlot
              art={logoArt}
              alt={t.art.logoHat}
              pendingLabel={t.art.pending}
              className={styles.hat}
              sizes="64px"
              priority
            />
          ) : (
            <PixelArt rows={HAT_LOGO.rows} palette={HAT_LOGO.palette} className={styles.hat} />
          )}
          <span className={styles.wordmark} aria-hidden="true">
            {t.nav.brand}
          </span>
        </Link>

        <NavMenu
          links={links}
          language={{
            href: localePath(target, path),
            label: t.lang.switchTo,
            ariaLabel: t.lang.switchLabel,
            hrefLang: target,
          }}
          navLabel={t.nav.label}
          network={t.nav.network}
          networkLabel={t.nav.networkLabel}
          connectWallet={t.nav.connectWallet}
          connectWalletSoon={t.nav.connectWalletSoon}
          openMenu={t.nav.openMenu}
          closeMenu={t.nav.closeMenu}
        />
      </div>

      <div className={styles.divider} aria-hidden="true">
        <PixelArt
          rows={ORNAMENT.rows}
          palette={ORNAMENT.palette}
          className={`${styles.ornament} ${styles.ornamentStart}`}
        />
        <PixelArt
          rows={ORNAMENT.rows}
          palette={ORNAMENT.palette}
          className={`${styles.ornament} ${styles.ornamentEnd}`}
        />
      </div>
    </header>
  );
}
