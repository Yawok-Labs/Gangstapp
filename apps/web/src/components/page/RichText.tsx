import type { ReactNode } from "react";

import styles from "./Content.module.css";

const TOKEN = /(`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const LINK = /^\[([^\]]+)\]\(([^)\s]+)\)$/;

/**
 * Renders dictionary copy with two inline marks: `code` and [label](https://url).
 * Keeps UI copy in the dictionary without HTML strings.
 */
export function RichText({ text }: { text: string }): ReactNode {
  return text.split(TOKEN).map((part, index) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={index} className={styles.inline}>
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = LINK.exec(part);
    if (link) {
      const [, label, href] = link;
      const external = href?.startsWith("http");
      return (
        <a key={index} href={href} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}>
          {label}
        </a>
      );
    }
    return part;
  });
}
