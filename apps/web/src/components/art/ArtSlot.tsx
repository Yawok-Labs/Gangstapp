import Image from "next/image";

import type { ResolvedArt } from "@/lib/art.server";

import styles from "./ArtSlot.module.css";

export interface ArtSlotProps {
  art: ResolvedArt;
  /** Accessible description of the illustration. */
  alt: string;
  /** Label shown inside the placeholder while the art is pending. */
  pendingLabel: string;
  className?: string;
  /** Hint for responsive image loading. */
  sizes?: string;
  priority?: boolean;
}

/**
 * Shows a designer illustration, or a dashed placeholder naming the expected
 * file. All art is static.
 */
export function ArtSlot({
  art,
  alt,
  pendingLabel,
  className,
  sizes = "50vw",
  priority = false,
}: ArtSlotProps) {
  const classes = [styles.slot, className].filter(Boolean).join(" ");

  if (!art.available) {
    return (
      <div
        className={`${classes} ${styles.placeholder}`}
        role="img"
        aria-label={alt}
        data-art={art.key}
        data-state="pending"
      >
        <span className={styles.file}>{art.src.slice(1)}</span>
        <span className={styles.pending}>{pendingLabel}</span>
      </div>
    );
  }

  return (
    <div className={classes} data-art={art.key} data-state="ready">
      {/* Pixel art must not be resampled: skip the optimizer. */}
      <Image
        src={art.src}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        unoptimized
        className={styles.image}
      />
    </div>
  );
}
